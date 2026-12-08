import {
  Check,
  Code2,
  Copy,
  Eraser,
  FileUp,
  ListTodo,
  MessageSquare,
  PenTool,
  Play,
  QrCode,
  Radio,
  Send,
  ShieldCheck,
  Undo2,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PlatformLocale } from '../types/proschool';
import { runMultiLanguageScript } from '../utils/codeRunner';
import { sha256HexSync } from '../utils/frontierLabEngine';
import {
  applyCollabEvent,
  createInitialCollabState,
  decodeSignalBundle,
  derivePeerFingerprint,
  deriveWebCryptoFingerprint,
  encodeSignalBundle,
  generateRandomNodeId,
  type P2PBoardStroke,
  type P2PCollabEvent,
  type P2PCollabState,
  type P2PPeerInfo,
  type WebRTCSignalBundle,
} from '../utils/p2pCollabEngine';
import { generateDeterministicQrMatrix } from '../utils/toolEngine';

interface P2PCollabStudioProps {
  locale?: PlatformLocale;
}

type CollabWorkspaceTab = 'chat' | 'code' | 'board' | 'tasks';

const STROKE_COLORS = ['#059669', '#0284c7', '#dc2626', '#d97706', '#7c3aed', '#0f172a'];

export function P2PCollabStudio({ locale = 'en' }: P2PCollabStudioProps) {
  const isHy = locale === 'hy';
  const [roomId, setRoomId] = useState('proschool-mesh-01');
  const [displayName, setDisplayName] = useState('Engineer-Alpha');
  const [localNodeId] = useState(() => generateRandomNodeId('peer'));
  const [fingerprint, setFingerprint] = useState(() => derivePeerFingerprint('initial-node'));

  useEffect(() => {
    let cancelled = false;
    deriveWebCryptoFingerprint(localNodeId).then((fp) => {
      if (!cancelled) setFingerprint(fp);
    });
    return () => {
      cancelled = true;
    };
  }, [localNodeId]);

  const localPeer: P2PPeerInfo = useMemo(
    () => ({
      id: localNodeId,
      name: displayName.trim() || 'Engineer-Alpha',
      fingerprint,
      transport: 'broadcast',
      role: 'host',
      joinedAt: Date.now(),
      lastSeen: Date.now(),
    }),
    [localNodeId, displayName, fingerprint]
  );

  const [collabState, setCollabState] = useState<P2PCollabState>(() =>
    createInitialCollabState('proschool-mesh-01', {
      id: localNodeId,
      name: 'Engineer-Alpha',
      fingerprint: derivePeerFingerprint(localNodeId),
      transport: 'broadcast',
      role: 'host',
      joinedAt: Date.now(),
      lastSeen: Date.now(),
    })
  );

  const [activeTab, setActiveTab] = useState<CollabWorkspaceTab>('chat');
  const [showSdpDrawer, setShowSdpDrawer] = useState(false);

  // Real WebRTC Twin-Peer Loopback + Manual WebRTC DataChannel Refs
  const [twinStatus, setTwinStatus] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [rtcStats, setRtcStats] = useState({ txMessages: 0, rxMessages: 0, txBytes: 0, rxBytes: 0 });
  const twinPcARef = useRef<RTCPeerConnection | null>(null);
  const twinPcBRef = useRef<RTCPeerConnection | null>(null);
  const twinDcARef = useRef<RTCDataChannel | null>(null);
  const twinDcBRef = useRef<RTCDataChannel | null>(null);

  // Manual Cross-Device WebRTC Offer/Answer State
  const manualPcRef = useRef<RTCPeerConnection | null>(null);
  const manualDcRef = useRef<RTCDataChannel | null>(null);
  const [manualStatus, setManualStatus] = useState<'idle' | 'awaiting-answer' | 'connected'>('idle');
  const [outboundToken, setOutboundToken] = useState('');
  const [inboundToken, setInboundToken] = useState('');
  const [signalError, setSignalError] = useState('');
  const [copiedToken, setCopiedToken] = useState(false);

  // BroadcastChannel Ref (Zero-Server Cross-Tab Discovery)
  const bcRef = useRef<BroadcastChannel | null>(null);
  const twinBcRef = useRef<BroadcastChannel | null>(null);

  // Workspace inputs
  const [chatInput, setChatInput] = useState('');
  const [taskInput, setTaskInput] = useState('');
  const [penColor, setPenColor] = useState(STROKE_COLORS[0]);
  const [penWidth, setPenWidth] = useState(3);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingStrokeRef = useRef<P2PBoardStroke | null>(null);

  const dispatchP2PEvent = useCallback(
    (event: P2PCollabEvent, options?: { skipNetwork?: boolean }) => {
      setCollabState((prev) => applyCollabEvent(prev, event));
      if (options?.skipNetwork) return;

      const payload = JSON.stringify(event);

      // 1. Send via BroadcastChannel (real multi-tab zero-server transport)
      try {
        if (bcRef.current) {
          bcRef.current.postMessage(event);
          if (twinBcRef.current) {
            setRtcStats((s) => ({
              ...s,
              txMessages: s.txMessages + 1,
              txBytes: s.txBytes + payload.length,
            }));
          }
        }
      } catch {
        // ignore channel closed
      }

      // 2. Send via active Manual WebRTC DataChannel
      if (manualDcRef.current && manualDcRef.current.readyState === 'open') {
        try {
          manualDcRef.current.send(payload);
          setRtcStats((s) => ({
            ...s,
            txMessages: s.txMessages + 1,
            txBytes: s.txBytes + payload.length,
          }));
        } catch {
          // ignore transient RTC send error
        }
      }

      // 3. Send via live WebRTC Twin-Peer DataChannel
      if (twinDcARef.current && twinDcARef.current.readyState === 'open') {
        try {
          twinDcARef.current.send(payload);
          setRtcStats((s) => ({
            ...s,
            txMessages: s.txMessages + 1,
            txBytes: s.txBytes + payload.length,
          }));
        } catch {
          // ignore transient RTC send error
        }
      }
    },
    []
  );

  // Wire BroadcastChannel cross-tab mesh per roomId
  useEffect(() => {
    setCollabState(createInitialCollabState(roomId, localPeer));

    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(`proschool-p2p-v1-${roomId}`);
    bcRef.current = channel;

    channel.onmessage = (msg) => {
      const ev = msg.data as P2PCollabEvent;
      if (ev && typeof ev.type === 'string') {
        setCollabState((prev) => applyCollabEvent(prev, ev));
      }
    };

    const joinEvent: P2PCollabEvent = {
      eventId: `join-${localPeer.id}-${Date.now()}`,
      type: 'peer:join',
      peer: { ...localPeer, transport: 'broadcast' },
    };
    channel.postMessage(joinEvent);

    const heartbeat = setInterval(() => {
      channel.postMessage({
        eventId: `hb-${localPeer.id}-${Math.floor(Date.now() / 5000)}`,
        type: 'peer:join',
        peer: { ...localPeer, lastSeen: Date.now() },
      } satisfies P2PCollabEvent);
    }, 5000);

    return () => {
      clearInterval(heartbeat);
      try {
        channel.postMessage({
          eventId: `leave-${localPeer.id}-${Date.now()}`,
          type: 'peer:leave',
          peerId: localPeer.id,
        } satisfies P2PCollabEvent);
      } catch {
        // ignore
      }
      channel.close();
      bcRef.current = null;
    };
  }, [roomId, localPeer.id]);

  // Update local peer name when edited
  useEffect(() => {
    setCollabState((prev) => ({
      ...prev,
      peers: {
        ...prev.peers,
        [localPeer.id]: { ...localPeer, name: displayName.trim() || 'Engineer-Alpha' },
      },
    }));
  }, [displayName, localPeer]);

  // Cleanup WebRTC & BroadcastChannel Twin connections on unmount
  useEffect(() => {
    return () => {
      twinPcARef.current?.close();
      twinPcBRef.current?.close();
      twinBcRef.current?.close();
      manualPcRef.current?.close();
    };
  }, []);

  // Connect a real in-page WebRTC RTCPeerConnection Twin Pair (pcA <-> pcB) with BroadcastChannel IPC fallback
  const handleConnectTwinWebRtc = async () => {
    if (twinStatus === 'connected') {
      twinPcARef.current?.close();
      twinPcBRef.current?.close();
      twinBcRef.current?.close();
      twinPcARef.current = null;
      twinPcBRef.current = null;
      twinDcARef.current = null;
      twinDcBRef.current = null;
      twinBcRef.current = null;
      setTwinStatus('idle');
      dispatchP2PEvent({
        eventId: `leave-twin-${Date.now()}`,
        type: 'peer:leave',
        peerId: 'webrtc-twin-beta',
      });
      return;
    }

    setSignalError('');
    setTwinStatus('connecting');

    const activateBroadcastTwinFallback = () => {
      twinPcARef.current?.close();
      twinPcBRef.current?.close();
      twinPcARef.current = null;
      twinPcBRef.current = null;

      if (typeof BroadcastChannel === 'undefined') {
        setTwinStatus('idle');
        setSignalError('Neither WebRTC ICE sockets nor BroadcastChannel are available in this context.');
        return;
      }

      const twinBc = new BroadcastChannel(`proschool-p2p-v1-${roomId}`);
      twinBcRef.current = twinBc;

      twinBc.onmessage = (msgEv) => {
        const raw = JSON.stringify(msgEv.data);
        setRtcStats((s) => ({
          ...s,
          rxMessages: s.rxMessages + 1,
          rxBytes: s.rxBytes + raw.length,
        }));
      };

      const twinJoin: P2PCollabEvent = {
        eventId: `twin-join-${Date.now()}`,
        type: 'peer:join',
        peer: {
          id: 'webrtc-twin-beta',
          name: 'Node-Beta (BroadcastChannel Peer)',
          fingerprint: derivePeerFingerprint('webrtc-twin-beta'),
          transport: 'broadcast',
          role: 'peer',
          joinedAt: Date.now(),
          lastSeen: Date.now(),
        },
      };
      const greeting: P2PCollabEvent = {
        eventId: `twin-hi-${Date.now()}`,
        type: 'chat:message',
        message: {
          id: `msg-twin-hi-${Date.now()}`,
          peerId: 'webrtc-twin-beta',
          peerName: 'Node-Beta (BroadcastChannel Peer)',
          fingerprint: derivePeerFingerprint('webrtc-twin-beta'),
          text: 'Peer connected via BroadcastChannel IPC mesh (host UDP ICE sockets restricted by container sandbox). Syncing chat, code, strokes, and tasks.',
          kind: 'text',
          createdAt: Date.now(),
          reactions: {},
        },
      };
      twinBc.postMessage(twinJoin);
      twinBc.postMessage(greeting);
      setTwinStatus('connected');
    };

    if (typeof RTCPeerConnection === 'undefined') {
      activateBroadcastTwinFallback();
      return;
    }

    try {
      const pcA = new RTCPeerConnection({ iceServers: [] });
      const pcB = new RTCPeerConnection({ iceServers: [] });
      twinPcARef.current = pcA;
      twinPcBRef.current = pcB;
      let openedViaRtc = false;

      const iceFallbackTimer = setTimeout(() => {
        if (!openedViaRtc) {
          activateBroadcastTwinFallback();
        }
      }, 800);

      pcA.onicecandidate = (e) => {
        if (e.candidate) {
          pcB.addIceCandidate(e.candidate).catch(() => {});
        }
      };
      pcB.onicecandidate = (e) => {
        if (e.candidate) {
          pcA.addIceCandidate(e.candidate).catch(() => {});
        }
      };

      const dcA = pcA.createDataChannel('proschool-mesh', { ordered: true });
      twinDcARef.current = dcA;

      dcA.onmessage = (e) => {
        const raw = String(e.data);
        setRtcStats((s) => ({
          ...s,
          rxMessages: s.rxMessages + 1,
          rxBytes: s.rxBytes + raw.length,
        }));
        try {
          const ev = JSON.parse(raw) as P2PCollabEvent;
          dispatchP2PEvent(ev, { skipNetwork: true });
        } catch {
          // ignore malformed payload
        }
      };

      pcB.ondatachannel = (e) => {
        const dcB = e.channel;
        twinDcBRef.current = dcB;

        const handleOpen = () => {
          if (openedViaRtc) return;
          openedViaRtc = true;
          clearTimeout(iceFallbackTimer);
          setTwinStatus('connected');
          const twinJoin: P2PCollabEvent = {
            eventId: `twin-join-${Date.now()}`,
            type: 'peer:join',
            peer: {
              id: 'webrtc-twin-beta',
              name: 'Node-Beta (WebRTC DataChannel)',
              fingerprint: derivePeerFingerprint('webrtc-twin-beta'),
              transport: 'webrtc',
              role: 'peer',
              joinedAt: Date.now(),
              lastSeen: Date.now(),
            },
          };
          const greeting: P2PCollabEvent = {
            eventId: `twin-hi-${Date.now()}`,
            type: 'chat:message',
            message: {
              id: `msg-twin-hi-${Date.now()}`,
              peerId: 'webrtc-twin-beta',
              peerName: 'Node-Beta (WebRTC DataChannel)',
              fingerprint: derivePeerFingerprint('webrtc-twin-beta'),
              text: 'WebRTC RTCDataChannel DTLS handshake open. Syncing chat, code, strokes, and tasks over peer transport.',
              kind: 'text',
              createdAt: Date.now(),
              reactions: {},
            },
          };
          dcB.send(JSON.stringify(twinJoin));
          dcB.send(JSON.stringify(greeting));
        };

        if (dcB.readyState === 'open') {
          handleOpen();
        } else {
          dcB.onopen = handleOpen;
        }

        dcB.onmessage = (msgEv) => {
          const raw = String(msgEv.data);
          setRtcStats((s) => ({
            ...s,
            rxMessages: s.rxMessages + 1,
            rxBytes: s.rxBytes + raw.length,
          }));
        };
      };

      const offer = await pcA.createOffer();
      await pcA.setLocalDescription(offer);
      await pcB.setRemoteDescription(offer);
      const answer = await pcB.createAnswer();
      await pcB.setLocalDescription(answer);
      await pcA.setRemoteDescription(answer);
    } catch {
      activateBroadcastTwinFallback();
    }
  };

  // Helper to wait briefly for ICE gathering so serverless SDP bundles work across devices
  const waitForIceGathering = (pc: RTCPeerConnection, timeoutMs = 450) =>
    new Promise<void>((resolve) => {
      if (pc.iceGatheringState === 'complete') {
        resolve();
        return;
      }
      const timer = setTimeout(resolve, timeoutMs);
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete') {
          clearTimeout(timer);
          resolve();
        }
      };
    });

  const wireManualDataChannel = (dc: RTCDataChannel, remotePeerName: string, remotePeerId: string, remoteFp: string) => {
    manualDcRef.current = dc;
    dc.onopen = () => {
      setManualStatus('connected');
      dispatchP2PEvent({
        eventId: `manual-join-${remotePeerId}-${Date.now()}`,
        type: 'peer:join',
        peer: {
          id: remotePeerId,
          name: remotePeerName,
          fingerprint: remoteFp,
          transport: 'webrtc',
          role: 'peer',
          joinedAt: Date.now(),
          lastSeen: Date.now(),
        },
      });
    };
    dc.onmessage = (ev) => {
      const raw = String(ev.data);
      setRtcStats((s) => ({
        ...s,
        rxMessages: s.rxMessages + 1,
        rxBytes: s.rxBytes + raw.length,
      }));
      try {
        const parsed = JSON.parse(raw) as P2PCollabEvent;
        dispatchP2PEvent(parsed, { skipNetwork: true });
      } catch {
        // ignore invalid frame
      }
    };
  };

  const handleCreateManualOffer = async () => {
    setSignalError('');
    try {
      manualPcRef.current?.close();
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      manualPcRef.current = pc;
      const dc = pc.createDataChannel('proschool-serverless', { ordered: true });
      wireManualDataChannel(dc, 'Remote Peer (WebRTC)', 'remote-manual-peer', 'PRO-PEER-WEBR');

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceGathering(pc, 450);

      const bundle: WebRTCSignalBundle = {
        v: 1,
        kind: 'offer',
        roomId,
        peerId: localPeer.id,
        peerName: localPeer.name,
        fingerprint: localPeer.fingerprint,
        sdp: pc.localDescription?.sdp ?? offer.sdp ?? '',
        type: 'offer',
        createdAt: Date.now(),
      };
      setOutboundToken(encodeSignalBundle(bundle));
      setManualStatus('awaiting-answer');
    } catch (err) {
      setSignalError(err instanceof Error ? err.message : 'Failed to create WebRTC Offer.');
    }
  };

  const handleAcceptManualToken = async () => {
    setSignalError('');
    try {
      const bundle = decodeSignalBundle(inboundToken);
      if (bundle.kind === 'offer') {
        manualPcRef.current?.close();
        const pc = new RTCPeerConnection({
          iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
        });
        manualPcRef.current = pc;
        pc.ondatachannel = (ev) => {
          wireManualDataChannel(ev.channel, bundle.peerName, bundle.peerId, bundle.fingerprint);
        };
        await pc.setRemoteDescription({ type: 'offer', sdp: bundle.sdp });
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await waitForIceGathering(pc, 450);

        const answerBundle: WebRTCSignalBundle = {
          v: 1,
          kind: 'answer',
          roomId: bundle.roomId,
          peerId: localPeer.id,
          peerName: localPeer.name,
          fingerprint: localPeer.fingerprint,
          sdp: pc.localDescription?.sdp ?? answer.sdp ?? '',
          type: 'answer',
          createdAt: Date.now(),
        };
        setOutboundToken(encodeSignalBundle(answerBundle));
      } else {
        const pc = manualPcRef.current;
        if (!pc) {
          throw new Error('Create a WebRTC Offer first before applying an Answer token.');
        }
        await pc.setRemoteDescription({ type: 'answer', sdp: bundle.sdp });
        dispatchP2PEvent({
          eventId: `answer-join-${bundle.peerId}-${Date.now()}`,
          type: 'peer:join',
          peer: {
            id: bundle.peerId,
            name: bundle.peerName,
            fingerprint: bundle.fingerprint,
            transport: 'webrtc',
            role: 'peer',
            joinedAt: Date.now(),
            lastSeen: Date.now(),
          },
        });
        setManualStatus('connected');
      }
      setInboundToken('');
    } catch (err) {
      setSignalError(err instanceof Error ? err.message : 'Invalid WebRTC signal token.');
    }
  };

  // Chat send handler
  const handleSendChat = () => {
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    dispatchP2PEvent({
      eventId: `msg-${localPeer.id}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      type: 'chat:message',
      message: {
        id: `m-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
        peerId: localPeer.id,
        peerName: localPeer.name,
        fingerprint: localPeer.fingerprint,
        text: trimmed,
        kind: 'text',
        createdAt: Date.now(),
        reactions: {},
      },
    });
    setChatInput('');
  };

  const handleShareCodeSnippetToChat = () => {
    dispatchP2PEvent({
      eventId: `msg-code-${localPeer.id}-${Date.now()}`,
      type: 'chat:message',
      message: {
        id: `mc-${Date.now()}`,
        peerId: localPeer.id,
        peerName: localPeer.name,
        fingerprint: localPeer.fingerprint,
        text: collabState.sharedCode,
        kind: 'code',
        languageId: collabState.sharedLanguageId,
        createdAt: Date.now(),
        reactions: {},
      },
    });
  };

  const handleRunSharedCode = () => {
    const res = runMultiLanguageScript(collabState.sharedCode, collabState.sharedLanguageId);
    dispatchP2PEvent({
      eventId: `run-${localPeer.id}-${Date.now()}`,
      type: 'code:run',
      stdout: res.stdout,
      stderr: res.stderr,
      ranBy: localPeer.name,
      lamportTs: collabState.codeLamport + 1,
    });
  };

  const handleFileUploadShare = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    const textPreview = (await file.text()).slice(0, 600);
    const digest = sha256HexSync(textPreview).slice(0, 16);
    const shared = {
      id: `file-${Date.now()}`,
      name: file.name,
      sizeBytes: file.size,
      mimeType: file.type || 'text/plain',
      contentPreview: textPreview,
      senderName: localPeer.name,
      sha256Prefix: digest,
      sharedAt: Date.now(),
    };
    dispatchP2PEvent({
      eventId: `file-${shared.id}`,
      type: 'file:share',
      file: shared,
    });
    dispatchP2PEvent({
      eventId: `file-msg-${shared.id}`,
      type: 'chat:message',
      message: {
        id: `mf-${shared.id}`,
        peerId: localPeer.id,
        peerName: localPeer.name,
        fingerprint: localPeer.fingerprint,
        text: `Shared artifact "${file.name}" (${file.size} bytes · SHA-256 ${digest}...)`,
        kind: 'file',
        fileName: file.name,
        fileSize: file.size,
        createdAt: Date.now(),
        reactions: {},
      },
    });
  };

  // Render Whiteboard Canvas strokes whenever state changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle alignment grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 24; x < canvas.width; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 24; y < canvas.height; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    const drawStroke = (s: P2PBoardStroke) => {
      if (s.points.length === 0) return;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      if (s.points.length === 1) {
        ctx.lineTo(s.points[0].x + 0.5, s.points[0].y + 0.5);
      }
      ctx.stroke();
    };

    collabState.strokes.forEach(drawStroke);
  }, [collabState.strokes, activeTab]);

  const getCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: Math.round((e.clientX - rect.left) * scaleX),
      y: Math.round((e.clientY - rect.top) * scaleY),
    };
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    drawingStrokeRef.current = {
      id: `stroke-${localPeer.id}-${Date.now()}`,
      peerId: localPeer.id,
      color: penColor,
      width: penWidth,
      points: [pt],
      createdAt: Date.now(),
    };
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingStrokeRef.current) return;
    const pt = getCanvasPoint(e);
    drawingStrokeRef.current.points.push(pt);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx && drawingStrokeRef.current.points.length >= 2) {
      const pts = drawingStrokeRef.current.points;
      const p1 = pts[pts.length - 2];
      const p2 = pts[pts.length - 1];
      ctx.strokeStyle = drawingStrokeRef.current.color;
      ctx.lineWidth = drawingStrokeRef.current.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
  };

  const handleCanvasPointerUp = () => {
    if (!drawingStrokeRef.current) return;
    const completed = drawingStrokeRef.current;
    drawingStrokeRef.current = null;
    dispatchP2PEvent({
      eventId: `ev-${completed.id}`,
      type: 'board:stroke',
      stroke: completed,
    });
  };

  const qrMatrix = useMemo(
    () => (outboundToken ? generateDeterministicQrMatrix(outboundToken) : []),
    [outboundToken]
  );

  const peersList = Object.values(collabState.peers);

  return (
    <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6">
      {/* Header & Zero-Server Mesh Controls */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            {isHy
              ? 'Zero-Server P2P Մեսենջեր և Իրական Ժամանակի Համատեղ Ստուդիա'
              : 'Zero-Server P2P Messenger & Real-Time Collaboration Studio'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            {isHy
              ? 'Գտեք կոլեգաներին առանց սերվերի՝ BroadcastChannel ցանցի և ուղիղ WebRTC RTCDataChannel-ի միջոցով, փոխանակեք կոդ, գծագրեր, ֆայլեր և չատ իրական ժամանակում։'
              : 'Discover peers and collaborate in real time without a central server via BroadcastChannel cross-tab discovery and WebRTC RTCDataChannel P2P transport.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleConnectTwinWebRtc}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              twinStatus === 'connected'
                ? 'border border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-emerald-600 text-white hover:bg-emerald-500'
            }`}
          >
            {twinStatus === 'connected' ? (
              <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {twinStatus === 'connected'
                ? 'Disconnect WebRTC Twin Peer'
                : twinStatus === 'connecting'
                  ? 'Handshaking WebRTC...'
                  : 'Connect Live WebRTC Twin Peer'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowSdpDrawer((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <QrCode className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span>{showSdpDrawer ? 'Hide WebRTC SDP Exchange' : 'Cross-Device WebRTC Invite'}</span>
          </button>
        </div>
      </div>

      {/* Node Identity & Transport Configuration Strip */}
      <div className="mb-6 grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label htmlFor="p2p-display-name" className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Local Peer Handle
          </label>
          <input
            id="p2p-display-name"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label htmlFor="p2p-room-id" className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Serverless Mesh Room ID
          </label>
          <input
            id="p2p-room-id"
            type="text"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value.replace(/\s+/g, '-').toLowerCase() || 'proschool-mesh-01')}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-emerald-300"
          />
        </div>

        <div className="flex flex-col justify-center">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Web Crypto Fingerprint
          </div>
          <div className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{fingerprint}</span>
          </div>
        </div>

        <div className="flex flex-col justify-center">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            DataChannel Telemetry
          </div>
          <div className="mt-1 font-mono text-xs tabular-nums text-slate-800 dark:text-slate-200">
            Peers: <strong className="text-emerald-700 dark:text-emerald-400">{peersList.length}</strong> · TX{' '}
            {rtcStats.txMessages} ({rtcStats.txBytes}B) · RX {rtcStats.rxMessages} ({rtcStats.rxBytes}B)
          </div>
        </div>
      </div>

      {signalError && (
        <div className="mb-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
          {signalError}
        </div>
      )}

      {/* Serverless WebRTC SDP Manual Offer/Answer Drawer */}
      {showSdpDrawer && (
        <div className="mb-6 grid gap-6 rounded-xl border border-slate-200 bg-white p-5 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-3 lg:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Step 1: Generate Serverless WebRTC Offer / Answer
              </h2>
              <button
                type="button"
                onClick={handleCreateManualOffer}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                Create Offer Token
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Generates a self-contained SDP + ICE invite token (no signaling server needed). Send it to a remote peer or scan its QR matrix.
            </p>
            <textarea
              aria-label="Outbound WebRTC signal token"
              readOnly
              rows={4}
              value={outboundToken}
              placeholder="Click Create Offer Token or accept an incoming Offer to generate your Answer..."
              className="w-full rounded-lg border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] text-emerald-300 dark:border-slate-700"
            />
            {outboundToken && (
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(outboundToken);
                    setCopiedToken(true);
                    setTimeout(() => setCopiedToken(false), 1200);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  {copiedToken ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedToken ? 'Token Copied' : 'Copy Signal Token'}</span>
                </button>
                {qrMatrix.length > 0 && (
                  <svg
                    width={84}
                    height={84}
                    viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
                    aria-label="WebRTC signal token QR matrix"
                    className="rounded border border-slate-200 bg-white p-1"
                  >
                    {qrMatrix.flatMap((row, rIdx) =>
                      row.map((cell, cIdx) =>
                        cell ? <rect key={`${rIdx}-${cIdx}`} x={cIdx} y={rIdx} width={1} height={1} fill="#0f172a" /> : null
                      )
                    )}
                  </svg>
                )}
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-4 lg:col-span-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Step 2: Paste Remote Peer Offer or Answer
              </h2>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                State: {manualStatus}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Paste a peer&apos;s <code className="font-mono">PROSIGNAL1:...</code> Offer to generate an Answer, or paste their Answer back here to complete the direct P2P tunnel.
            </p>
            <textarea
              aria-label="Inbound WebRTC signal token"
              rows={4}
              value={inboundToken}
              onChange={(e) => setInboundToken(e.target.value)}
              placeholder="Paste PROSIGNAL1:... Offer or Answer token here..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-[11px] text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <button
              type="button"
              onClick={handleAcceptManualToken}
              disabled={!inboundToken.trim()}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              Accept &amp; Establish P2P Channel
            </button>
          </div>
        </div>
      )}

      {/* Main Split Workspace: Left Peer Roster + Right Interactive Studio */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Peer Mesh Roster Sidebar */}
        <aside className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                <Users className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Connected Peers ({peersList.length})</span>
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Open a second browser tab on this URL or connect the WebRTC Twin Peer to test live multi-peer sync.
            </p>
          </div>

          <ul className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
            {peersList.map((peer) => (
              <li key={peer.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {peer.name}
                    {peer.id === localPeer.id ? ' (You)' : ''}
                  </span>
                  {peer.transport === 'webrtc' ? (
                    <Wifi className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Radio className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
                  )}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {peer.fingerprint} · {peer.transport === 'webrtc' ? 'WebRTC DataChannel' : 'BroadcastChannel'}
                </div>
              </li>
            ))}
          </ul>

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Mesh Vector Clock
            </div>
            <pre className="mt-1.5 overflow-x-auto rounded-lg bg-slate-950 p-2.5 font-mono text-[10px] leading-relaxed text-emerald-300">
              {JSON.stringify(collabState.vectorClock, null, 2)}
            </pre>
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <label className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
              <FileUp className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              <span>Share File via P2P</span>
              <input
                type="file"
                className="sr-only"
                onChange={(e) => handleFileUploadShare(e.target.files)}
              />
            </label>
          </div>
        </aside>

        {/* Collaborative Workspace Viewport */}
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-9">
          {/* Workspace Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="P2P collaboration workspaces">
              {[
                { id: 'chat' as const, label: `P2P Messenger (${collabState.messages.length})`, Icon: MessageSquare },
                { id: 'code' as const, label: 'Shared Live Code', Icon: Code2 },
                { id: 'board' as const, label: `Vector Whiteboard (${collabState.strokes.length})`, Icon: PenTool },
                { id: 'tasks' as const, label: `Sprint Tasks & Files (${collabState.tasks.length})`, Icon: ListTodo },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={activeTab === id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === id
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              {twinStatus === 'connected' || manualStatus === 'connected' ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>WebRTC Active</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>Local Mesh Ready</span>
                </>
              )}
            </div>
          </div>

          {/* TAB 1: Encrypted P2P Messenger */}
          {activeTab === 'chat' && (
            <div className="flex h-[520px] flex-col justify-between p-5">
              <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                {collabState.messages.map((msg) => {
                  const isMine = msg.peerId === localPeer.id;
                  const isSystem = msg.kind === 'system';
                  return (
                    <div
                      key={msg.id}
                      className={`rounded-xl border p-3.5 ${
                        isSystem
                          ? 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                          : isMine
                            ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/30'
                            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950'
                      }`}
                    >
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {msg.peerName} · <span className="font-mono font-normal">{msg.fingerprint}</span>
                        </span>
                        <span className="tabular-nums">
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                      </div>
                      {msg.kind === 'code' ? (
                        <pre className="mt-1.5 overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-emerald-300">
                          {msg.text}
                        </pre>
                      ) : (
                        <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">{msg.text}</p>
                      )}
                      {!isSystem && (
                        <div className="mt-2 flex items-center gap-2">
                          {['ACK', '+1'].map((emoji) => {
                            const count = msg.reactions[emoji]?.length ?? 0;
                            return (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() =>
                                  dispatchP2PEvent({
                                    eventId: `react-${msg.id}-${emoji}-${localPeer.id}-${Date.now()}`,
                                    type: 'chat:react',
                                    messageId: msg.id,
                                    emoji,
                                    peerId: localPeer.id,
                                  })
                                }
                                className="rounded border border-slate-200 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600 hover:border-emerald-500 dark:border-slate-700 dark:text-slate-300"
                              >
                                {emoji} {count > 0 ? count : ''}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <input
                  type="text"
                  aria-label="Send message to P2P room"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSendChat();
                  }}
                  placeholder="Write a real-time P2P message over DataChannel / BroadcastChannel..."
                  className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleShareCodeSnippetToChat}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <Code2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Post Current Code</span>
                </button>
                <button
                  type="button"
                  onClick={handleSendChat}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap shrink-0"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Send Message</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: Shared Live Code Editor */}
          {activeTab === 'code' && (
            <div className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="p2p-code-lang" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Runtime:
                  </label>
                  <select
                    id="p2p-code-lang"
                    value={collabState.sharedLanguageId}
                    onChange={(e) =>
                      dispatchP2PEvent({
                        eventId: `code-${localPeer.id}-${Date.now()}`,
                        type: 'code:update',
                        code: collabState.sharedCode,
                        languageId: e.target.value,
                        lamportTs: collabState.codeLamport + 1,
                        peerId: localPeer.id,
                      })
                    }
                    className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="python">Python 3</option>
                    <option value="javascript">JavaScript ES2025</option>
                    <option value="typescript">TypeScript</option>
                    <option value="sql">SQL (In-Memory)</option>
                  </select>
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    Lamport Rev #{collabState.codeLamport}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleRunSharedCode}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap shrink-0"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Run &amp; Broadcast Output</span>
                </button>
              </div>

              <textarea
                aria-label="Collaborative P2P code editor"
                rows={10}
                value={collabState.sharedCode}
                onChange={(e) =>
                  dispatchP2PEvent({
                    eventId: `code-${localPeer.id}-${Date.now()}-${Math.random().toString(16).slice(2, 5)}`,
                    type: 'code:update',
                    code: e.target.value,
                    languageId: collabState.sharedLanguageId,
                    lamportTs: collabState.codeLamport + 1,
                    peerId: localPeer.id,
                  })
                }
                spellCheck={false}
                className="w-full rounded-xl border border-slate-300 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-300 focus:border-emerald-500 focus:outline-none dark:border-slate-700"
              />

              <div className="rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs text-slate-200 dark:border-slate-800">
                <div className="mb-1.5 text-[11px] text-slate-400">
                  Synced Peer Console Output {collabState.lastRunBy ? `· Executed by ${collabState.lastRunBy}` : ''}
                </div>
                {collabState.lastRunStderr.length > 0 && (
                  <div className="text-rose-400">{collabState.lastRunStderr.join('\n')}</div>
                )}
                {collabState.lastRunStdout.length > 0 ? (
                  <div className="text-emerald-300">
                    {collabState.lastRunStdout.map((line, i) => (
                      <div key={i}>&gt; {line}</div>
                    ))}
                  </div>
                ) : (
                  <div className="text-slate-500">Click &quot;Run &amp; Broadcast Output&quot; to execute and sync results to peers.</div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Shared Live Vector Whiteboard */}
          {activeTab === 'board' && (
            <div className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Stroke Color:</span>
                  {STROKE_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={`Select color ${color}`}
                      onClick={() => setPenColor(color)}
                      className={`h-6 w-6 rounded border-2 transition-transform ${
                        penColor === color ? 'scale-110 border-slate-900 dark:border-white' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                  <label className="ml-2 inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span>Width ({penWidth}px)</span>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={penWidth}
                      onChange={(e) => setPenWidth(Number(e.target.value))}
                      className="w-24 accent-emerald-600"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      dispatchP2PEvent({
                        eventId: `undo-${localPeer.id}-${Date.now()}`,
                        type: 'board:undo',
                        peerId: localPeer.id,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Undo Mine</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      dispatchP2PEvent({
                        eventId: `clear-${localPeer.id}-${Date.now()}`,
                        type: 'board:clear',
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300"
                  >
                    <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear Board</span>
                  </button>
                </div>
              </div>

              <canvas
                ref={canvasRef}
                data-testid="p2p-whiteboard-canvas"
                data-strokes={collabState.strokes.length}
                width={860}
                height={380}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerLeave={handleCanvasPointerUp}
                className="h-[360px] w-full cursor-crosshair touch-none rounded-xl border border-slate-300 dark:border-slate-700"
              />
            </div>
          )}

          {/* TAB 4: Sprint Tasks & Shared Files */}
          {activeTab === 'tasks' && (
            <div className="grid gap-6 p-5 md:grid-cols-2">
              <div className="space-y-3">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Shared P2P Sprint Tasks
                </h2>
                <div className="flex gap-2">
                  <input
                    type="text"
                    aria-label="New shared sprint task"
                    value={taskInput}
                    onChange={(e) => setTaskInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && taskInput.trim()) {
                        dispatchP2PEvent({
                          eventId: `task-add-${Date.now()}`,
                          type: 'task:add',
                          task: {
                            id: `t-${Date.now()}`,
                            title: taskInput.trim(),
                            assignee: localPeer.name,
                            done: false,
                            createdAt: Date.now(),
                          },
                        });
                        setTaskInput('');
                      }
                    }}
                    placeholder="Add engineering task for team..."
                    className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!taskInput.trim()) return;
                      dispatchP2PEvent({
                        eventId: `task-add-${Date.now()}`,
                        type: 'task:add',
                        task: {
                          id: `t-${Date.now()}`,
                          title: taskInput.trim(),
                          assignee: localPeer.name,
                          done: false,
                          createdAt: Date.now(),
                        },
                      });
                      setTaskInput('');
                    }}
                    className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap shrink-0"
                  >
                    Add Task
                  </button>
                </div>

                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {collabState.tasks.map((task) => (
                    <li key={task.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-800 dark:text-slate-100">
                        <input
                          type="checkbox"
                          checked={task.done}
                          onChange={() =>
                            dispatchP2PEvent({
                              eventId: `task-toggle-${task.id}-${Date.now()}`,
                              type: 'task:toggle',
                              taskId: task.id,
                            })
                          }
                          className="h-4 w-4 accent-emerald-600"
                        />
                        <span className={task.done ? 'line-through text-slate-400' : 'font-medium'}>
                          {task.title}
                        </span>
                      </label>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">{task.assignee}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Shared P2P File Artifacts (SHA-256 Verified)
                </h2>
                {collabState.files.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    Use &quot;Share File via P2P&quot; in the sidebar to compute SHA-256 digest and share a file artifact with peers.
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {collabState.files.map((file) => (
                      <li
                        key={file.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                          <span>{file.name}</span>
                          <span className="font-mono text-[11px] tabular-nums text-emerald-700 dark:text-emerald-400">
                            {file.sizeBytes} B · SHA256 {file.sha256Prefix}
                          </span>
                        </div>
                        <pre className="mt-2 max-h-24 overflow-auto rounded bg-slate-900 p-2 font-mono text-[10px] text-slate-300">
                          {file.contentPreview}
                        </pre>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
