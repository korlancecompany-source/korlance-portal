import http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';

interface RoomPeer {
  ws: WebSocket;
  role: 'hr' | 'student';
  name: string;
}

const rooms = new Map<string, Set<RoomPeer>>();

export function attachInterviewWebSocketServer(server: http.Server) {
  const wss = new WebSocketServer({ server, path: '/ws/interview' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws/interview', 'http://localhost');
    const roomId = url.searchParams.get('room') || '';
    const roleParam = url.searchParams.get('role') === 'student' ? 'student' : 'hr';
    const name = url.searchParams.get('name') || (roleParam === 'hr' ? 'KORLANCE HR' : 'Student');

    if (!roomId) {
      ws.close(1008, 'Missing room ID');
      return;
    }

    if (!rooms.has(roomId)) {
      rooms.set(roomId, new Set());
    }
    const peer: RoomPeer = { ws, role: roleParam, name };
    const roomPeers = rooms.get(roomId)!;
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
