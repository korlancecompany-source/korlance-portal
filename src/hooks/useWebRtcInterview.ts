import { useCallback, useEffect, useRef, useState } from 'react';
import { getAuthToken } from '@/services/apiClient';
import { formatTime12 } from '@/utils/format';

export type InterviewParticipantRole = 'hr' | 'student';
export type WebRtcConnectionState = 'waiting' | 'connecting' | 'connected' | 'disconnected';

export interface InterviewChatMessage {
  id: string;
  senderRole: InterviewParticipantRole;
  senderName: string;
  text: string;
  sentAt: string; // 12-hour hh:mm AM/PM
}

type SignalMessage =
  | { type: 'join'; from: InterviewParticipantRole; name: string }
  | { type: 'host-ready'; name: string }
  | { type: 'bye'; from: InterviewParticipantRole; name: string }
  | { type: 'renegotiate' }
  | { type: 'offer'; sdp: RTCSessionDescriptionInit }
  | { type: 'answer'; sdp: RTCSessionDescriptionInit }
  | { type: 'ice'; candidate: RTCIceCandidateInit }
  | { type: 'chat'; message: InterviewChatMessage }
  | { type: 'prompt-sync'; prompt: string; codeAnswer: string }
  | {
      type: 'student-violation';
      warningsCount: number;
      reason: string;
      eventType: 'fullscreen' | 'tab' | 'clipboard';
      at: string;
    };

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
  iceCandidatePoolSize: 4,
};

interface UseWebRtcInterviewOptions {
  roomId: string;
  role: InterviewParticipantRole;
  displayName: string;
  initialPrompt: string;
  initialCodePad: string;
  welcomeSenderName: string;
  enabled: boolean;
  onPeerEndedCall?: (peerName: string) => void;
  onStudentViolation?: (payload: {
    warningsCount: number;
    reason: string;
    eventType: 'fullscreen' | 'tab' | 'clipboard';
    at: string;
  }) => void;
}

/**
 * Real browser peer-to-peer WebRTC hook over BroadcastChannel signalling.
 * Streams live camera & audio between HR and Student tabs on the same origin,
 * while also synchronising 12-hour AM/PM live chat and the collaborative coding/prompt pad.
 * Phase 2 backend upgrade: swap BroadcastChannel with a WebSocket gateway in contracts.ts.
 */
export function useWebRtcInterview({
  roomId,
  role,
  displayName,
  initialPrompt,
  initialCodePad,
  welcomeSenderName,
  enabled,
  onPeerEndedCall,
  onStudentViolation,
}: UseWebRtcInterviewOptions) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);

  const [camEnabled, setCamEnabled] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [remoteHasAudio, setRemoteHasAudio] = useState(false);
  const [remoteHasVideo, setRemoteHasVideo] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [mediaError, setMediaError] = useState('');

  const [peerOnline, setPeerOnline] = useState(false);
  const [peerName, setPeerName] = useState('');
  const [connectionState, setConnectionState] = useState<WebRtcConnectionState>('waiting');

  const [messages, setMessages] = useState<InterviewChatMessage[]>(() => [
    {
      id: 'init-welcome',
      senderRole: 'hr',
      senderName: welcomeSenderName,
      text: 'Welcome to the KORLANCE Round 2 Interview Room. Enable your camera & mic when ready.',
      sentAt: formatTime12(new Date().toISOString()),
    },
  ]);
  const [sharedPrompt, setSharedPrompt] = useState(initialPrompt);
  const [sharedResponsePad, setSharedResponsePad] = useState(initialCodePad);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const wsConnectedRef = useRef(false);
  const peerOnlineRef = useRef(false);
  const offerInFlightRef = useRef(false);
  const pendingOfferRef = useRef(false);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteTracksRef = useRef<{ audio?: MediaStreamTrack; video?: MediaStreamTrack }>({});
  const screenStreamRef = useRef<MediaStream | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);

  const postSignal = useCallback((msg: SignalMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
      return;
    }
    channelRef.current?.postMessage(msg);
  }, []);
  const onPeerEndedRef = useRef(onPeerEndedCall);
  onPeerEndedRef.current = onPeerEndedCall;
  const onViolationRef = useRef(onStudentViolation);
  onViolationRef.current = onStudentViolation;

  const stopTracks = (stream: MediaStream | null) => {
    stream?.getTracks().forEach((track) => track.stop());
  };

  const syncRemoteStream = useCallback(() => {
    const tracks: MediaStreamTrack[] = [];
    const audioTrack = remoteTracksRef.current.audio;
    const videoTrack = remoteTracksRef.current.video;
    if (audioTrack && audioTrack.readyState !== 'ended') {
      tracks.push(audioTrack);
    }
    if (videoTrack && videoTrack.readyState !== 'ended') {
      tracks.push(videoTrack);
    }
    setRemoteHasAudio(Boolean(audioTrack && audioTrack.readyState !== 'ended' && audioTrack.enabled));
    setRemoteHasVideo(Boolean(videoTrack && videoTrack.readyState !== 'ended' && videoTrack.enabled));
    setRemoteStream(tracks.length > 0 ? new MediaStream(tracks) : null);
  }, []);

  const attachLocalTracks = useCallback(async (pc: RTCPeerConnection, stream: MediaStream | null) => {
    if (pc.signalingState === 'closed') return;
    const transceivers = pc.getTransceivers();
    const senders = pc.getSenders();
    const tracks = stream ? stream.getTracks() : [];

    for (const track of tracks) {
      const matchingTransceiver = transceivers.find(
        (t) =>
          t.sender.track?.kind === track.kind ||
          t.receiver.track?.kind === track.kind
      );
      if (matchingTransceiver) {
        await matchingTransceiver.sender.replaceTrack(track);
        if (
          matchingTransceiver.direction === 'recvonly' ||
          matchingTransceiver.direction === 'inactive'
        ) {
          matchingTransceiver.direction = 'sendrecv';
        }
      } else {
        const senderByTrack = senders.find((s) => s.track?.kind === track.kind);
        if (senderByTrack) {
          await senderByTrack.replaceTrack(track);
        } else if (stream) {
          pc.addTrack(track, stream);
        }
      }
    }

    const activeKinds = new Set(tracks.map((t) => t.kind));
    for (const sender of pc.getSenders()) {
      if (sender.track && !activeKinds.has(sender.track.kind)) {
        await sender.replaceTrack(null);
      }
    }
  }, []);

  const ensurePeerConnection = useCallback(() => {
    if (pcRef.current && pcRef.current.signalingState !== 'closed') {
      return pcRef.current;
    }

    const pc = new RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;

    void attachLocalTracks(pc, localStreamRef.current);

    if (role === 'hr') {
      const hasAudio = pc
        .getTransceivers()
        .some((t) => t.receiver.track?.kind === 'audio' || t.sender.track?.kind === 'audio');
      const hasVideo = pc
        .getTransceivers()
        .some((t) => t.receiver.track?.kind === 'video' || t.sender.track?.kind === 'video');
      if (!hasAudio) pc.addTransceiver('audio', { direction: 'sendrecv' });
      if (!hasVideo) pc.addTransceiver('video', { direction: 'sendrecv' });
    }

    pc.ontrack = (event) => {
      const track = event.track;
      if (track.kind === 'audio') {
        remoteTracksRef.current.audio = track;
      } else if (track.kind === 'video') {
        remoteTracksRef.current.video = track;
      }
      track.onunmute = () => syncRemoteStream();
      track.onmute = () => syncRemoteStream();
      track.onended = () => {
        if (track.kind === 'audio' && remoteTracksRef.current.audio === track) {
          delete remoteTracksRef.current.audio;
        }
        if (track.kind === 'video' && remoteTracksRef.current.video === track) {
          delete remoteTracksRef.current.video;
        }
        syncRemoteStream();
      };
      syncRemoteStream();
      peerOnlineRef.current = true;
      setPeerOnline(true);
      setConnectionState('connected');
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        postSignal({
          type: 'ice',
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if (st === 'connected') {
        setConnectionState('connected');
        peerOnlineRef.current = true;
        setPeerOnline(true);
      } else if (st === 'connecting') {
        setConnectionState('connecting');
      } else if (st === 'disconnected' || st === 'failed' || st === 'closed') {
        setConnectionState('disconnected');
      }
    };

    return pc;
  }, [attachLocalTracks, postSignal, role, syncRemoteStream]);

  const createAndSendOffer = useCallback(async () => {
    if (role !== 'hr') return;
    const pc = ensurePeerConnection();
    if (offerInFlightRef.current || pc.signalingState !== 'stable') {
      pendingOfferRef.current = true;
      return;
    }
    await attachLocalTracks(pc, localStreamRef.current);
    for (const t of pc.getTransceivers()) {
      if (t.sender.track && (t.direction === 'recvonly' || t.direction === 'inactive')) {
        t.direction = 'sendrecv';
      }
    }
    offerInFlightRef.current = true;
    pendingOfferRef.current = false;
    setConnectionState('connecting');
    try {
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      await pc.setLocalDescription(offer);
      postSignal({ type: 'offer', sdp: offer });
    } catch {
      // Peer offline or signalling mid-transition
    } finally {
      offerInFlightRef.current = false;
      if (pendingOfferRef.current && pc.signalingState === 'stable') {
        pendingOfferRef.current = false;
        void createAndSendOffer();
      }
    }
  }, [attachLocalTracks, ensurePeerConnection, postSignal, role]);

  useEffect(() => {
    if (!enabled || !roomId) return;

    const channel =
      typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel(`korlance_interview_webrtc_${roomId}`)
        : null;
    channelRef.current = channel;

    const flushIce = async (pc: RTCPeerConnection) => {
      const queued = pendingIceRef.current.splice(0);
      for (const candidate of queued) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // Ignore stale ICE
        }
      }
    };

    const handleSignal = async (msg: SignalMessage) => {
      if (!msg) return;

      if (msg.type === 'chat') {
        setMessages((prev) =>
          prev.some((m) => m.id === msg.message.id) ? prev : [...prev, msg.message]
        );
        return;
      }

      if (msg.type === 'prompt-sync') {
        setSharedPrompt(msg.prompt);
        setSharedResponsePad(msg.codeAnswer);
        return;
      }

      if (msg.type === 'student-violation') {
        onViolationRef.current?.({
          warningsCount: msg.warningsCount,
          reason: msg.reason,
          eventType: msg.eventType,
          at: msg.at,
        });
        return;
      }

      if (msg.type === 'host-ready') {
        if (role === 'student') {
          const wasOffline = !peerOnlineRef.current;
          peerOnlineRef.current = true;
          setPeerOnline(true);
          setPeerName(msg.name);
          if (
            wasOffline ||
            !pcRef.current ||
            pcRef.current.connectionState !== 'connected'
          ) {
            postSignal({
              type: 'join',
              from: 'student',
              name: displayName,
            });
          }
        }
        return;
      }

      if (msg.type === 'join') {
        if (msg.from !== role) {
          peerOnlineRef.current = true;
          setPeerOnline(true);
          setPeerName(msg.name);
          const pc = pcRef.current;
          const needsInitialOffer =
            !pc ||
            pc.connectionState === 'new' ||
            pc.connectionState === 'disconnected' ||
            pc.connectionState === 'failed' ||
            pc.connectionState === 'closed';
          if (role === 'hr' && needsInitialOffer) {
            await createAndSendOffer();
          }
        }
        return;
      }

      if (msg.type === 'renegotiate') {
        if (role === 'hr') {
          await createAndSendOffer();
        }
        return;
      }

      if (msg.type === 'offer') {
        if (role !== 'student') return;
        const pc = ensurePeerConnection();
        setConnectionState('connecting');
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          await attachLocalTracks(pc, localStreamRef.current);
          for (const t of pc.getTransceivers()) {
            if (t.sender.track && (t.direction === 'recvonly' || t.direction === 'inactive')) {
              t.direction = 'sendrecv';
            }
          }
          await flushIce(pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          postSignal({ type: 'answer', sdp: answer });
        } catch {
          // Ignore malformed offer
        }
        return;
      }

      if (msg.type === 'answer') {
        if (role !== 'hr' || !pcRef.current) return;
        try {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          await flushIce(pcRef.current);
          if (pendingOfferRef.current) {
            pendingOfferRef.current = false;
            await createAndSendOffer();
          }
        } catch {
          // Ignore stale answer
        }
        return;
      }

      if (msg.type === 'ice') {
        const pc = pcRef.current;
        if (!pc || !pc.remoteDescription) {
          pendingIceRef.current.push(msg.candidate);
          return;
        }
        try {
          await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
        } catch {
          // Ignore failed ICE candidate
        }
        return;
      }

      if (msg.type === 'bye' && msg.from !== role) {
        peerOnlineRef.current = false;
        setPeerOnline(false);
        remoteTracksRef.current = {};
        setRemoteHasAudio(false);
        setRemoteHasVideo(false);
        setRemoteStream(null);
        setConnectionState('disconnected');
        pcRef.current?.close();
        pcRef.current = null;
        onPeerEndedRef.current?.(msg.name);
      }
    };

    if (channel) {
      channel.onmessage = (event: MessageEvent<SignalMessage>) => {
        if (!wsConnectedRef.current) {
          void handleSignal(event.data);
        }
      };
    }

    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsToken = getAuthToken() || '';
    const wsUrl = `${wsProtocol}//${window.location.host}/ws/interview?room=${encodeURIComponent(
      roomId
    )}&role=${encodeURIComponent(role)}&name=${encodeURIComponent(displayName)}&token=${encodeURIComponent(
      wsToken
    )}`;
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      ws.onopen = () => {
        wsConnectedRef.current = true;
        announce();
      };
      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(String(ev.data)) as SignalMessage;
          void handleSignal(parsed);
        } catch {
          // Ignore non-JSON WS message
        }
      };
      ws.onclose = () => {
        wsConnectedRef.current = false;
      };
      ws.onerror = () => {
        wsConnectedRef.current = false;
      };
    } catch {
      wsConnectedRef.current = false;
    }

    const announce = () => {
      if (role === 'hr') {
        postSignal({ type: 'host-ready', name: displayName });
      } else {
        postSignal({
          type: 'join',
          from: 'student',
          name: displayName,
        });
      }
    };

    announce();
    const hb = window.setInterval(() => {
      if (!peerOnlineRef.current) announce();
    }, 2500);

    return () => {
      peerOnlineRef.current = false;
      window.clearInterval(hb);
      postSignal({ type: 'bye', from: role, name: displayName });
      if (ws) {
        ws.close();
        wsRef.current = null;
        wsConnectedRef.current = false;
      }
      if (channel) {
        channel.close();
        channelRef.current = null;
      }
      pcRef.current?.close();
      pcRef.current = null;
    };
  }, [
    attachLocalTracks,
    createAndSendOffer,
    displayName,
    enabled,
    ensurePeerConnection,
    postSignal,
    role,
    roomId,
  ]);

  const toggleCameraAndMic = useCallback(
    async (wantCam: boolean, wantMic: boolean): Promise<{ ok: boolean; cam: boolean; mic: boolean }> => {
      setMediaError('');
      const prevStream = localStreamRef.current;

      if (!wantCam && !wantMic) {
        stopTracks(prevStream);
        localStreamRef.current = null;
        setLocalStream(null);
        setCamEnabled(false);
        setMicEnabled(false);
        setMicLevel(0);
        const pc = pcRef.current;
        if (pc && pc.signalingState !== 'closed') {
          await attachLocalTracks(pc, null);
        }
        return { ok: true, cam: false, mic: false };
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setMediaError('Browser MediaDevices API is unavailable in this environment.');
        return { ok: false, cam: false, mic: false };
      }

      try {
        const existingVideo = prevStream
          ?.getVideoTracks()
          .find((t) => t.readyState === 'live');
        const existingAudio = prevStream
          ?.getAudioTracks()
          .find((t) => t.readyState === 'live');

        if (!wantCam && existingVideo) existingVideo.stop();
        if (!wantMic && existingAudio) existingAudio.stop();

        const needCam = wantCam && !existingVideo;
        const needMic = wantMic && !existingAudio;

        let acquired: MediaStream | null = null;
        if (needCam || needMic) {
          try {
            acquired = await navigator.mediaDevices.getUserMedia({
              video: needCam ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } : false,
              audio: needMic
                ? {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                  }
                : false,
            });
          } catch (firstErr) {
            const firstName = (firstErr as { name?: string })?.name;
            if (firstName === 'OverconstrainedError') {
              acquired = await navigator.mediaDevices.getUserMedia({
                video: needCam,
                audio: needMic,
              });
            } else {
              throw firstErr;
            }
          }
        }

        const nextTracks: MediaStreamTrack[] = [];
        const finalVid = wantCam
          ? acquired?.getVideoTracks()[0] ?? existingVideo
          : undefined;
        const finalAud = wantMic
          ? acquired?.getAudioTracks()[0] ?? existingAudio
          : undefined;
        if (finalVid) {
          finalVid.enabled = true;
          nextTracks.push(finalVid);
        }
        if (finalAud) {
          finalAud.enabled = true;
          nextTracks.push(finalAud);
        }

        const stream = new MediaStream(nextTracks);
        localStreamRef.current = stream;
        setLocalStream(stream);
        const actualCam = Boolean(finalVid && finalVid.readyState === 'live');
        const actualMic = Boolean(finalAud && finalAud.readyState === 'live');
        setCamEnabled(actualCam);
        setMicEnabled(actualMic);

        const pc = pcRef.current;
        if (pc && pc.signalingState !== 'closed') {
          await attachLocalTracks(pc, stream);
          if (role === 'hr') {
            await createAndSendOffer();
          } else {
            postSignal({ type: 'renegotiate' });
          }
        }
        return { ok: true, cam: actualCam, mic: actualMic };
      } catch (err) {
        const name = (err as { name?: string })?.name;
        if (name === 'NotAllowedError') {
          setMediaError('Camera/microphone permission was denied in browser settings.');
        } else if (name === 'NotFoundError') {
          setMediaError('No camera or microphone hardware was detected on this device.');
        } else {
          setMediaError(
            err instanceof Error ? err.message : 'Camera or microphone permission unavailable.'
          );
        }
        return { ok: false, cam: camEnabled, mic: micEnabled };
      }
    },
    [attachLocalTracks, camEnabled, createAndSendOffer, micEnabled, postSignal, role]
  );

  // Live microphone audio meter so Student & HR can verify microphone voice capture
  useEffect(() => {
    const audioTrack = localStream?.getAudioTracks().find((t) => t.readyState === 'live');
    if (!audioTrack || !micEnabled) {
      setMicLevel(0);
      return;
    }

    let audioCtx: AudioContext | null = null;
    let timer = 0;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      audioCtx = new Ctx();
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      const source = audioCtx.createMediaStreamSource(new MediaStream([audioTrack]));
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      timer = window.setInterval(() => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        setMicLevel(Math.min(100, Math.round(avg * 2.2)));
      }, 120);
    } catch {
      setMicLevel(0);
    }

    return () => {
      if (timer) window.clearInterval(timer);
      if (audioCtx && audioCtx.state !== 'closed') {
        void audioCtx.close().catch(() => {});
      }
    };
  }, [localStream, micEnabled]);

  const toggleScreenShare = useCallback(async () => {
    const swapVideoTrack = (track: MediaStreamTrack | null) => {
      const pc = pcRef.current;
      if (!pc || pc.signalingState === 'closed') return;
      const vidSender =
        pc.getSenders().find((s) => s.track?.kind === 'video') ??
        pc.getTransceivers().find((t) => t.receiver.track?.kind === 'video')?.sender;
      if (vidSender) {
        void vidSender.replaceTrack(track);
      }
    };

    if (screenSharing) {
      stopTracks(screenStreamRef.current);
      screenStreamRef.current = null;
      setScreenStream(null);
      setScreenSharing(false);
      swapVideoTrack(localStreamRef.current?.getVideoTracks()[0] ?? null);
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaError('Screen sharing is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = stream;
      setScreenStream(stream);
      setScreenSharing(true);
      const screenTrack = stream.getVideoTracks()[0];
      if (screenTrack) {
        swapVideoTrack(screenTrack);
        screenTrack.addEventListener('ended', () => {
          screenStreamRef.current = null;
          setScreenStream(null);
          setScreenSharing(false);
          swapVideoTrack(localStreamRef.current?.getVideoTracks()[0] ?? null);
        });
      }
    } catch {
      // User cancelled browser share prompt
    }
  }, [screenSharing]);

  const sendChatMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const msg: InterviewChatMessage = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        senderRole: role,
        senderName: displayName,
        text: trimmed,
        sentAt: formatTime12(new Date().toISOString()),
      };
      setMessages((prev) => [...prev, msg]);
      postSignal({ type: 'chat', message: msg });
    },
    [displayName, postSignal, role]
  );

  const reportStudentViolation = useCallback(
    (payload: {
      warningsCount: number;
      reason: string;
      eventType: 'fullscreen' | 'tab' | 'clipboard';
    }) => {
      postSignal({
        type: 'student-violation',
        ...payload,
        at: formatTime12(new Date().toISOString()),
      });
    },
    [postSignal]
  );

  const broadcastPadUpdate = useCallback(
    (nextPrompt: string, nextPad: string) => {
      setSharedPrompt(nextPrompt);
      setSharedResponsePad(nextPad);
      postSignal({
        type: 'prompt-sync',
        prompt: nextPrompt,
        codeAnswer: nextPad,
      });
    },
    [postSignal]
  );

  const leaveRoom = useCallback(() => {
    stopTracks(localStreamRef.current);
    stopTracks(screenStreamRef.current);
    localStreamRef.current = null;
    screenStreamRef.current = null;
    remoteTracksRef.current = {};
    setLocalStream(null);
    setRemoteStream(null);
    setScreenStream(null);
    setCamEnabled(false);
    setMicEnabled(false);
    setMicLevel(0);
    setRemoteHasAudio(false);
    setRemoteHasVideo(false);
    setScreenSharing(false);
    postSignal({
      type: 'bye',
      from: role,
      name: displayName,
    });
    pcRef.current?.close();
    pcRef.current = null;
  }, [displayName, postSignal, role]);

  // Clean unmount track release
  useEffect(() => {
    return () => {
      stopTracks(localStreamRef.current);
      stopTracks(screenStreamRef.current);
      pcRef.current?.close();
      pcRef.current = null;
    };
  }, []);

  return {
    localStream,
    remoteStream,
    screenStream,
    camEnabled,
    micEnabled,
    micLevel,
    remoteHasAudio,
    remoteHasVideo,
    screenSharing,
    mediaError,
    peerOnline,
    peerName,
    connectionState,
    messages,
    sharedPrompt,
    sharedResponsePad,
    toggleCameraAndMic,
    toggleScreenShare,
    sendChatMessage,
    broadcastPadUpdate,
    reportStudentViolation,
    leaveRoom,
  };
}
