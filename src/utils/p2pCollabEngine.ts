export type P2PPeerRole = 'host' | 'peer' | 'lead' | 'reviewer' | 'developer' | 'observer';

export interface P2PPeerInfo {
  id: string;
  name: string;
  fingerprint: string;
  transport: 'webrtc' | 'broadcast' | 'local-twin';
  role: P2PPeerRole;
  joinedAt: number;
  lastSeen: number;
  typing?: boolean;
  micOn?: boolean;
  camOn?: boolean;
  screenSharing?: boolean;
  handRaised?: boolean;
}

export interface P2PTeamChannel {
  id: string;
  name: string;
  topic: string;
  kind: 'text' | 'voice' | 'code';
}

export interface P2PChatMessage {
  id: string;
  channelId?: string;
  peerId: string;
  peerName: string;
  fingerprint: string;
  text: string;
  kind: 'text' | 'code' | 'system' | 'file';
  languageId?: string;
  fileName?: string;
  fileSize?: number;
  createdAt: number;
  reactions: Record<string, string[]>;
}

export interface P2PBoardStroke {
  id: string;
  peerId: string;
  color: string;
  width: number;
  points: { x: number; y: number }[];
  createdAt: number;
}

export type P2PTaskStatus = 'backlog' | 'in_progress' | 'review' | 'done';

export interface P2PTaskItem {
  id: string;
  title: string;
  assignee: string;
  done: boolean;
  status?: P2PTaskStatus;
  points?: number;
  createdAt: number;
}

export interface P2PReviewComment {
  id: string;
  line: number;
  authorName: string;
  fingerprint: string;
  body: string;
  resolved: boolean;
  createdAt: number;
}

export interface P2PCodeReview {
  id: string;
  title: string;
  branch: string;
  baselineCode: string;
  authorName: string;
  verdict: 'open' | 'approved' | 'changes_requested';
  comments: P2PReviewComment[];
  updatedAt: number;
}

export interface P2PPollOption {
  id: string;
  label: string;
  votes: string[];
}

export interface P2PTeamPoll {
  id: string;
  question: string;
  createdBy: string;
  options: P2PPollOption[];
  createdAt: number;
}

export interface P2PSharedFile {
  id: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  contentPreview: string;
  senderName: string;
  sha256Prefix: string;
  sharedAt: number;
}

export interface P2PCollabState {
  roomId: string;
  peers: Record<string, P2PPeerInfo>;
  channels: P2PTeamChannel[];
  messages: P2PChatMessage[];
  sharedCode: string;
  sharedLanguageId: string;
  codeLamport: number;
  codeUpdatedBy: string;
  lastRunStdout: string[];
  lastRunStderr: string[];
  lastRunBy: string;
  strokes: P2PBoardStroke[];
  tasks: P2PTaskItem[];
  files: P2PSharedFile[];
  reviews?: P2PCodeReview[];
  polls?: P2PTeamPoll[];
  vectorClock: Record<string, number>;
  appliedEventIds: Record<string, true>;
}

export type P2PCollabEvent =
  | { eventId: string; type: 'peer:join'; peer: P2PPeerInfo }
  | { eventId: string; type: 'peer:leave'; peerId: string }
  | { eventId: string; type: 'peer:typing'; peerId: string; typing: boolean }
  | { eventId: string; type: 'peer:role'; peerId: string; role: P2PPeerRole }
  | {
      eventId: string;
      type: 'peer:media';
      peerId: string;
      micOn?: boolean;
      camOn?: boolean;
      screenSharing?: boolean;
      handRaised?: boolean;
    }
  | { eventId: string; type: 'channel:create'; channel: P2PTeamChannel }
  | { eventId: string; type: 'chat:message'; message: P2PChatMessage }
  | { eventId: string; type: 'chat:react'; messageId: string; emoji: string; peerId: string }
  | {
      eventId: string;
      type: 'code:update';
      code: string;
      languageId: string;
      lamportTs: number;
      peerId: string;
    }
  | {
      eventId: string;
      type: 'code:run';
      stdout: string[];
      stderr: string[];
      ranBy: string;
      lamportTs: number;
    }
  | { eventId: string; type: 'board:stroke'; stroke: P2PBoardStroke }
  | { eventId: string; type: 'board:undo'; peerId?: string }
  | { eventId: string; type: 'board:clear' }
  | { eventId: string; type: 'task:add'; task: P2PTaskItem }
  | { eventId: string; type: 'task:toggle'; taskId: string }
  | { eventId: string; type: 'task:status'; taskId: string; status: P2PTaskStatus }
  | { eventId: string; type: 'file:share'; file: P2PSharedFile }
  | { eventId: string; type: 'review:create'; review: P2PCodeReview }
  | { eventId: string; type: 'review:comment'; reviewId: string; comment: P2PReviewComment }
  | { eventId: string; type: 'review:verdict'; reviewId: string; verdict: P2PCodeReview['verdict'] }
  | { eventId: string; type: 'poll:create'; poll: P2PTeamPoll }
  | { eventId: string; type: 'poll:vote'; pollId: string; optionId: string; peerId: string };

export interface WebRTCSignalBundle {
  v: 1;
  kind: 'offer' | 'answer';
  roomId: string;
  peerId: string;
  peerName: string;
  fingerprint: string;
  sdp: string;
  type: RTCSdpType;
  createdAt: number;
}

export function generateRandomNodeId(prefix = 'node'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(6);
    crypto.getRandomValues(buf);
    return `${prefix}-${Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('')}`;
  }
  return `${prefix}-${Math.random().toString(16).slice(2, 10)}`;
}

export function derivePeerFingerprint(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((i + 1) * 31);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const partA = (h1 >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 4);
  const partB = (h2 >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 4);
  return `PRO-${partA}-${partB}`;
}

export async function deriveWebCryptoFingerprint(seed: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`proschool-p2p:${seed}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    return `PRO-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
  }
  return derivePeerFingerprint(seed);
}

function utf8ToBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  const b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(b64Url: string): string {
  const padded = b64Url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64Url.length + 3) % 4);
  if (typeof atob === 'function') {
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function encodeSignalBundle(bundle: WebRTCSignalBundle): string {
  return `PROSIGNAL1:${utf8ToBase64Url(JSON.stringify(bundle))}`;
}

export function decodeSignalBundle(token: string): WebRTCSignalBundle {
  const trimmed = token.trim();
  if (!trimmed.startsWith('PROSIGNAL1:')) {
    throw new Error('Invalid invite token: expected PROSIGNAL1: prefix.');
  }
  const jsonText = base64UrlToUtf8(trimmed.slice('PROSIGNAL1:'.length));
  const parsed = JSON.parse(jsonText) as WebRTCSignalBundle;
  if (
    parsed.v !== 1 ||
    (parsed.kind !== 'offer' && parsed.kind !== 'answer') ||
    typeof parsed.sdp !== 'string' ||
    !parsed.sdp
  ) {
    throw new Error('Malformed WebRTC SDP bundle.');
  }
  return parsed;
}

export function tickVectorClock(
  clock: Record<string, number>,
  nodeId: string
): Record<string, number> {
  return {
    ...clock,
    [nodeId]: (clock[nodeId] ?? 0) + 1,
  };
}

export function mergeVectorClocks(
  a: Record<string, number>,
  b: Record<string, number>
): Record<string, number> {
  const merged: Record<string, number> = { ...a };
  for (const [k, v] of Object.entries(b)) {
    merged[k] = Math.max(merged[k] ?? 0, v);
  }
  return merged;
}

export function compareVectorClocks(
  a: Record<string, number>,
  b: Record<string, number>
): 'equal' | 'before' | 'after' | 'concurrent' {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let aLess = false;
  let bLess = false;
  for (const k of keys) {
    const va = a[k] ?? 0;
    const vb = b[k] ?? 0;
    if (va < vb) aLess = true;
    if (va > vb) bLess = true;
  }
  if (!aLess && !bLess) return 'equal';
  if (aLess && !bLess) return 'before';
  if (bLess && !aLess) return 'after';
  return 'concurrent';
}

export const DEFAULT_TEAM_CHANNELS: P2PTeamChannel[] = [
  { id: 'general', name: 'general', topic: 'Team announcements & zero-server P2P sync', kind: 'text' },
  { id: 'frontend-react', name: 'frontend-react', topic: 'UI components, CSS & browser performance', kind: 'text' },
  { id: 'ai-ml-lab', name: 'ai-ml-lab', topic: 'Neural architectures, Attention & edge weights', kind: 'text' },
  { id: 'voice-standup', name: 'voice-standup', topic: 'Live WebRTC audio/video/screen huddle', kind: 'voice' },
  { id: 'code-review', name: 'code-review', topic: 'Paired IDE snippets & PR feedback', kind: 'code' },
];

export function createInitialCollabState(
  roomId: string,
  localPeer: P2PPeerInfo
): P2PCollabState {
  const starterCode = `nodes = 4
round_id = "${roomId}"
total = 0
for i in range(1, 5):
    total += i
print(f"Mesh room {round_id}: {nodes} peers, checksum={total}")`;

  return {
    roomId,
    peers: { [localPeer.id]: localPeer },
    channels: DEFAULT_TEAM_CHANNELS.map((c) => ({ ...c })),
    messages: [
      {
        id: 'sys-init-1',
        channelId: 'general',
        peerId: 'system',
        peerName: 'Mesh Transport',
        fingerprint: 'PRO-0000-SYNC',
        text: `Zero-server P2P Team ready in "${roomId}". Open another tab for instant BroadcastChannel sync or exchange a WebRTC SDP invite.`,
        kind: 'system',
        createdAt: localPeer.joinedAt,
        reactions: {},
      },
    ],
    sharedCode: starterCode,
    sharedLanguageId: 'python',
    codeLamport: 1,
    codeUpdatedBy: localPeer.id,
    lastRunStdout: [],
    lastRunStderr: [],
    lastRunBy: '',
    strokes: [],
    tasks: [
      {
        id: 'task-seed-1',
        title: 'Exchange WebRTC SDP or pair local tab peer',
        assignee: localPeer.name,
        done: false,
        status: 'in_progress',
        points: 3,
        createdAt: localPeer.joinedAt,
      },
      {
        id: 'task-seed-2',
        title: 'Execute shared Python algorithm and review stdout',
        assignee: 'All Peers',
        done: false,
        status: 'backlog',
        points: 5,
        createdAt: localPeer.joinedAt,
      },
    ],
    files: [],
    reviews: [
      {
        id: 'pr-seed-1',
        title: 'feat/mesh-checksum: Deterministic room loop accumulator',
        branch: 'feat/mesh-checksum',
        baselineCode: `nodes = 4\ntotal = 0\nfor i in range(1, 5):\n    total += i\nprint(total)`,
        authorName: localPeer.name,
        verdict: 'open',
        comments: [
          {
            id: 'rc-seed-1',
            line: 2,
            authorName: 'Mesh Transport',
            fingerprint: 'PRO-0000-SYNC',
            body: 'Bind room_id into deterministic checksum output for multi-peer verification.',
            resolved: false,
            createdAt: localPeer.joinedAt,
          },
        ],
        updatedAt: localPeer.joinedAt,
      },
    ],
    polls: [
      {
        id: 'poll-seed-1',
        question: 'Select default transport escalation for mobile peers?',
        createdBy: localPeer.name,
        options: [
          { id: 'opt-1', label: 'WebRTC DataChannel + QR SDP', votes: [localPeer.id] },
          { id: 'opt-2', label: 'BroadcastChannel Same-Origin IPC', votes: [] },
        ],
        createdAt: localPeer.joinedAt,
      },
    ],
    vectorClock: { [localPeer.id]: 1 },
    appliedEventIds: {},
  };
}

export function applyCollabEvent(
  state: P2PCollabState,
  event: P2PCollabEvent
): P2PCollabState {
  // Strict idempotency guard for P2P mesh gossip / duplicates
  if (event.eventId && state.appliedEventIds[event.eventId]) {
    return state;
  }

  const nextApplied = event.eventId
    ? { ...state.appliedEventIds, [event.eventId]: true as const }
    : state.appliedEventIds;

  switch (event.type) {
    case 'peer:join': {
      return {
        ...state,
        peers: {
          ...state.peers,
          [event.peer.id]: event.peer,
        },
        vectorClock: tickVectorClock(state.vectorClock, event.peer.id),
        appliedEventIds: nextApplied,
      };
    }

    case 'peer:leave': {
      const nextPeers = { ...state.peers };
      delete nextPeers[event.peerId];
      return {
        ...state,
        peers: nextPeers,
        appliedEventIds: nextApplied,
      };
    }

    case 'peer:typing': {
      const target = state.peers[event.peerId];
      if (!target) return state;
      return {
        ...state,
        peers: {
          ...state.peers,
          [event.peerId]: { ...target, typing: event.typing, lastSeen: Date.now() },
        },
        appliedEventIds: nextApplied,
      };
    }

    case 'peer:media': {
      const target = state.peers[event.peerId];
      if (!target) return state;
      return {
        ...state,
        peers: {
          ...state.peers,
          [event.peerId]: {
            ...target,
            micOn: event.micOn ?? target.micOn,
            camOn: event.camOn ?? target.camOn,
            screenSharing: event.screenSharing ?? target.screenSharing,
            handRaised: event.handRaised ?? target.handRaised,
            lastSeen: Date.now(),
          },
        },
        appliedEventIds: nextApplied,
      };
    }

    case 'channel:create': {
      if (state.channels.some((c) => c.id === event.channel.id)) {
        return { ...state, appliedEventIds: nextApplied };
      }
      return {
        ...state,
        channels: [...state.channels, event.channel],
        appliedEventIds: nextApplied,
      };
    }

    case 'chat:message': {
      if (state.messages.some((m) => m.id === event.message.id)) {
        return { ...state, appliedEventIds: nextApplied };
      }
      const normalizedMsg: P2PChatMessage = {
        ...event.message,
        channelId: event.message.channelId || 'general',
      };
      const nextMsgs = [...state.messages, normalizedMsg].sort(
        (a, b) => a.createdAt - b.createdAt
      );
      return {
        ...state,
        messages: nextMsgs,
        vectorClock: tickVectorClock(state.vectorClock, event.message.peerId),
        appliedEventIds: nextApplied,
      };
    }

    case 'chat:react': {
      return {
        ...state,
        messages: state.messages.map((m) => {
          if (m.id !== event.messageId) return m;
          const currentReactors = m.reactions[event.emoji] ?? [];
          const exists = currentReactors.includes(event.peerId);
          const updated = exists
            ? currentReactors.filter((id) => id !== event.peerId)
            : [...currentReactors, event.peerId];
          return {
            ...m,
            reactions: {
              ...m.reactions,
              [event.emoji]: updated,
            },
          };
        }),
        appliedEventIds: nextApplied,
      };
    }

    case 'code:update': {
      // LWW Lamport conflict resolution with deterministic nodeId tie-break
      const isNewer =
        event.lamportTs > state.codeLamport ||
        (event.lamportTs === state.codeLamport && event.peerId >= state.codeUpdatedBy);
      if (!isNewer) {
        return { ...state, appliedEventIds: nextApplied };
      }
      return {
        ...state,
        sharedCode: event.code,
        sharedLanguageId: event.languageId,
        codeLamport: event.lamportTs,
        codeUpdatedBy: event.peerId,
        vectorClock: tickVectorClock(state.vectorClock, event.peerId),
        appliedEventIds: nextApplied,
      };
    }

    case 'code:run': {
      return {
        ...state,
        lastRunStdout: event.stdout,
        lastRunStderr: event.stderr,
        lastRunBy: event.ranBy,
        codeLamport: Math.max(state.codeLamport, event.lamportTs),
        appliedEventIds: nextApplied,
      };
    }

    case 'board:stroke': {
      if (state.strokes.some((s) => s.id === event.stroke.id)) {
        return { ...state, appliedEventIds: nextApplied };
      }
      return {
        ...state,
        strokes: [...state.strokes, event.stroke],
        vectorClock: tickVectorClock(state.vectorClock, event.stroke.peerId),
        appliedEventIds: nextApplied,
      };
    }

    case 'board:undo': {
      if (state.strokes.length === 0) {
        return { ...state, appliedEventIds: nextApplied };
      }
      if (!event.peerId) {
        return {
          ...state,
          strokes: state.strokes.slice(0, -1),
          appliedEventIds: nextApplied,
        };
      }
      const idx = [...state.strokes].reverse().findIndex((s) => s.peerId === event.peerId);
      if (idx === -1) return { ...state, appliedEventIds: nextApplied };
      const removeIdx = state.strokes.length - 1 - idx;
      return {
        ...state,
        strokes: state.strokes.filter((_, i) => i !== removeIdx),
        appliedEventIds: nextApplied,
      };
    }

    case 'board:clear': {
      return {
        ...state,
        strokes: [],
        appliedEventIds: nextApplied,
      };
    }

    case 'task:add': {
      if (state.tasks.some((t) => t.id === event.task.id)) {
        return { ...state, appliedEventIds: nextApplied };
      }
      return {
        ...state,
        tasks: [...state.tasks, event.task],
        appliedEventIds: nextApplied,
      };
    }

    case 'task:toggle': {
      return {
        ...state,
        tasks: state.tasks.map((t) => {
          if (t.id !== event.taskId) return t;
          const nextDone = !t.done;
          return {
            ...t,
            done: nextDone,
            status: nextDone ? 'done' : 'in_progress',
          };
        }),
        appliedEventIds: nextApplied,
      };
    }

    case 'task:status': {
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === event.taskId
            ? { ...t, status: event.status, done: event.status === 'done' }
            : t
        ),
        appliedEventIds: nextApplied,
      };
    }

    case 'peer:role': {
      const target = state.peers[event.peerId];
      if (!target) return { ...state, appliedEventIds: nextApplied };
      return {
        ...state,
        peers: {
          ...state.peers,
          [event.peerId]: { ...target, role: event.role, lastSeen: Date.now() },
        },
        appliedEventIds: nextApplied,
      };
    }

    case 'review:create': {
      const current = state.reviews ?? [];
      if (current.some((r) => r.id === event.review.id)) {
        return { ...state, appliedEventIds: nextApplied };
      }
      return {
        ...state,
        reviews: [event.review, ...current],
        appliedEventIds: nextApplied,
      };
    }

    case 'review:comment': {
      const current = state.reviews ?? [];
      return {
        ...state,
        reviews: current.map((r) =>
          r.id === event.reviewId
            ? {
                ...r,
                comments: r.comments.some((c) => c.id === event.comment.id)
                  ? r.comments
                  : [...r.comments, event.comment],
                updatedAt: Date.now(),
              }
            : r
        ),
        appliedEventIds: nextApplied,
      };
    }

    case 'review:verdict': {
      const current = state.reviews ?? [];
      return {
        ...state,
        reviews: current.map((r) =>
          r.id === event.reviewId ? { ...r, verdict: event.verdict, updatedAt: Date.now() } : r
        ),
        appliedEventIds: nextApplied,
      };
    }

    case 'poll:create': {
      const current = state.polls ?? [];
      if (current.some((p) => p.id === event.poll.id)) {
        return { ...state, appliedEventIds: nextApplied };
      }
      return {
        ...state,
        polls: [event.poll, ...current],
        appliedEventIds: nextApplied,
      };
    }

    case 'poll:vote': {
      const current = state.polls ?? [];
      return {
        ...state,
        polls: current.map((poll) => {
          if (poll.id !== event.pollId) return poll;
          return {
            ...poll,
            options: poll.options.map((opt) => {
              const withoutPeer = opt.votes.filter((v) => v !== event.peerId);
              return opt.id === event.optionId
                ? { ...opt, votes: [...withoutPeer, event.peerId] }
                : { ...opt, votes: withoutPeer };
            }),
          };
        }),
        appliedEventIds: nextApplied,
      };
    }

    case 'file:share': {
      if (state.files.some((f) => f.id === event.file.id)) {
        return { ...state, appliedEventIds: nextApplied };
      }
      return {
        ...state,
        files: [event.file, ...state.files],
        appliedEventIds: nextApplied,
      };
    }

    default:
      return state;
  }
}
