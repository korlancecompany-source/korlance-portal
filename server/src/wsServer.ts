import http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { db } from './db.js';
import { verifyToken } from './security.js';

type Row = Record<string, unknown>;

interface RoomPeer {
  ws: WebSocket;
  userKey: string;
  role: 'hr' | 'student';
  name: string;
}

const rooms = new Map<string, Set<RoomPeer>>();
const MAX_PEERS_PER_ROOM = 4;

export function attachInterviewWebSocketServer(server: http.Server) {
  const wss = new WebSocketServer({
    server,
    path: '/ws/interview',
    maxPayload: 64 * 1024, // 64 KB cap per signaling frame
  });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws/interview', 'http://localhost');
    const roomId = (url.searchParams.get('room') || '').trim();
    const token = (url.searchParams.get('token') || '').trim();

    if (!roomId || !token) {
      ws.close(1008, 'Missing room ID or authentication token');
      return;
    }

    const auth = verifyToken(token);
    if (!auth) {
      ws.close(1008, 'Invalid or expired WebSocket token');
      return;
    }

    const ivRow = db.prepare('SELECT * FROM interviews WHERE id = ?').get(roomId) as
      | Row
      | undefined;
    if (!ivRow) {
      ws.close(1008, 'Interview room not found');
      return;
    }

    let roleParam: 'hr' | 'student';
    let name: string;
    let userKey: string;

    if (auth.tokenType === 'staff') {
      const staffRow = db
        .prepare('SELECT id, name, status FROM staff_users WHERE id = ?')
        .get(auth.userId) as { id: string; name: string; status: string } | undefined;
      if (!staffRow || staffRow.status !== 'Active') {
        ws.close(1008, 'Staff account disabled or unauthorized');
        return;
      }
      roleParam = 'hr';
      name = staffRow.name || auth.name || 'KORLANCE HR';
      userKey = `staff:${staffRow.id}`;
    } else {
      if (String(ivRow.candidate_id) !== auth.candidateId) {
        ws.close(1008, 'Forbidden: interview room belongs to another candidate');
        return;
      }
      const candRow = db
        .prepare('SELECT id, round2_unlocked FROM candidates WHERE id = ?')
        .get(auth.candidateId) as { id: string; round2_unlocked: number } | undefined;
      if (!candRow || !candRow.round2_unlocked) {
        ws.close(1008, 'Round 2 interview room is not unlocked');
        return;
      }
      const stuRow = db
        .prepare('SELECT full_name FROM students WHERE id = ?')
        .get(auth.studentId) as { full_name: string } | undefined;
      roleParam = 'student';
      name = stuRow?.full_name || 'Candidate';
      userKey = `student:${auth.candidateId}`;
    }

    if (!rooms.has(roomId)) {
      rooms.set(roomId, new Set());
    }
    const roomPeers = rooms.get(roomId)!;

    // Close stale duplicate socket from the same participant on reconnect
    for (const existing of [...roomPeers]) {
      if (existing.userKey === userKey) {
        roomPeers.delete(existing);
        try {
          existing.ws.close(1000, 'Replaced by newer connection');
        } catch {
          // Ignore close errors
        }
      }
    }

    if (roomPeers.size >= MAX_PEERS_PER_ROOM) {
      ws.close(1008, 'Interview room is full');
      return;
    }

    const peer: RoomPeer = { ws, userKey, role: roleParam, name };
    roomPeers.add(peer);

    const broadcastToOthers = (raw: string) => {
      for (const other of roomPeers) {
        if (other !== peer && other.ws.readyState === WebSocket.OPEN) {
          other.ws.send(raw);
        }
      }
    };

    // Notify existing peer immediately of presence
    if (roleParam === 'hr') {
      broadcastToOthers(JSON.stringify({ type: 'host-ready', name }));
    } else {
      broadcastToOthers(JSON.stringify({ type: 'join', from: 'student', name }));
    }

    // Also tell newly joined peer about existing peers already waiting
    for (const existing of roomPeers) {
      if (existing !== peer && existing.ws.readyState === WebSocket.OPEN) {
        if (existing.role === 'hr') {
          ws.send(JSON.stringify({ type: 'host-ready', name: existing.name }));
        } else {
          ws.send(JSON.stringify({ type: 'join', from: 'student', name: existing.name }));
        }
      }
    }

    ws.on('message', (data) => {
      const text = data.toString();
      if (text.length > 64 * 1024) return;
      broadcastToOthers(text);
    });

    ws.on('close', () => {
      roomPeers.delete(peer);
      broadcastToOthers(JSON.stringify({ type: 'bye', from: peer.role, name: peer.name }));
      if (roomPeers.size === 0) {
        rooms.delete(roomId);
      }
    });
  });

  return wss;
}
