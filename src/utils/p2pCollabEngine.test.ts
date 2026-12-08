import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCollabEvent,
  compareVectorClocks,
  createInitialCollabState,
  decodeSignalBundle,
  derivePeerFingerprint,
  deriveWebCryptoFingerprint,
  encodeSignalBundle,
  mergeVectorClocks,
  tickVectorClock,
} from './p2pCollabEngine';

test('Peer fingerprint derivation is deterministic and formatted cleanly', async () => {
  const fp1 = derivePeerFingerprint('node-alpha-1');
  const fp2 = derivePeerFingerprint('node-alpha-1');
  assert.equal(fp1, fp2);
  assert.match(fp1, /^PRO-[0-9A-F]{4}-[0-9A-F]{4}$/);

  const wc = await deriveWebCryptoFingerprint('node-alpha-1');
  assert.match(wc, /^PRO-[0-9A-F]{4}-[0-9A-F]{4}$/);
});

test('WebRTC signal bundle encode/decode roundtrips and rejects invalid tokens', () => {
  const bundle = {
    v: 1 as const,
    kind: 'offer' as const,
    roomId: 'proschool-mesh-1',
    peerId: 'node-1234',
    peerName: 'Alice (WebRTC)',
    fingerprint: 'PRO-ABCD-1234',
    sdp: 'v=0\r\no=- 12345 2 IN IP4 127.0.0.1\r\ns=-\r\n',
    type: 'offer' as RTCSdpType,
    createdAt: 1700000000000,
  };
  const encoded = encodeSignalBundle(bundle);
  assert.ok(encoded.startsWith('PROSIGNAL1:'));
  const decoded = decodeSignalBundle(encoded);
  assert.equal(decoded.peerName, 'Alice (WebRTC)');
  assert.equal(decoded.sdp, bundle.sdp);

  assert.throws(() => decodeSignalBundle('INVALID_TOKEN'), /PROSIGNAL1/);
});

test('CRDT vector clocks detect causal ordering vs concurrency', () => {
  const a = tickVectorClock({ A: 1, B: 0 }, 'A'); // A:2, B:0
  const b = tickVectorClock({ A: 1, B: 0 }, 'B'); // A:1, B:1
  assert.equal(compareVectorClocks(a, b), 'concurrent');
  const merged = mergeVectorClocks(a, b);
  assert.deepEqual(merged, { A: 2, B: 1 });
  assert.equal(compareVectorClocks(a, merged), 'before');
  assert.equal(compareVectorClocks(merged, b), 'after');
});

test('applyCollabEvent enforces idempotency, LWW code sync, chat reactions, strokes, and tasks', () => {
  const peerA = {
    id: 'node-a',
    name: 'Alice',
    fingerprint: 'PRO-1111-2222',
    transport: 'webrtc' as const,
    role: 'host' as const,
    joinedAt: 1000,
    lastSeen: 1000,
  };
  let state = createInitialCollabState('mesh-room', peerA);

  const chatEv = {
    eventId: 'ev-msg-1',
    type: 'chat:message' as const,
    message: {
      id: 'm1',
      peerId: 'node-a',
      peerName: 'Alice',
      fingerprint: 'PRO-1111-2222',
      text: 'Hello over P2P DataChannel!',
      kind: 'text' as const,
      createdAt: 2000,
      reactions: {},
    },
  };
  state = applyCollabEvent(state, chatEv);
  const countAfterFirst = state.messages.length;
  // Replaying same eventId must be a no-op
  state = applyCollabEvent(state, chatEv);
  assert.equal(state.messages.length, countAfterFirst);

  // LWW code update: newer Lamport timestamp wins; stale timestamp is ignored
  state = applyCollabEvent(state, {
    eventId: 'ev-code-new',
    type: 'code:update',
    code: 'print("synced")',
    languageId: 'python',
    lamportTs: 5,
    peerId: 'node-b',
  });
  assert.equal(state.sharedCode, 'print("synced")');
  state = applyCollabEvent(state, {
    eventId: 'ev-code-stale',
    type: 'code:update',
    code: 'print("stale")',
    languageId: 'python',
    lamportTs: 2,
    peerId: 'node-c',
  });
  assert.equal(state.sharedCode, 'print("synced")');

  // Board stroke + undo
  state = applyCollabEvent(state, {
    eventId: 'ev-stroke-1',
    type: 'board:stroke',
    stroke: {
      id: 's1',
      peerId: 'node-a',
      color: '#059669',
      width: 3,
      points: [{ x: 10, y: 10 }, { x: 40, y: 40 }],
      createdAt: 3000,
    },
  });
  assert.equal(state.strokes.length, 1);
  state = applyCollabEvent(state, { eventId: 'ev-undo-1', type: 'board:undo', peerId: 'node-a' });
  assert.equal(state.strokes.length, 0);

  // Task add + toggle
  state = applyCollabEvent(state, {
    eventId: 'ev-task-1',
    type: 'task:add',
    task: { id: 't99', title: 'Audit P2P signature', assignee: 'Alice', done: false, createdAt: 4000 },
  });
  state = applyCollabEvent(state, { eventId: 'ev-task-2', type: 'task:toggle', taskId: 't99' });
  assert.equal(state.tasks.find((t) => t.id === 't99')?.done, true);
});

test('P2P Collab starter code executes cleanly via multi-language runner', async () => {
  const { runMultiLanguageScript } = await import('./codeRunner');
  const state = createInitialCollabState('proschool-mesh-01', {
    id: 'node-a',
    name: 'Alice',
    fingerprint: 'PRO-1111-2222',
    transport: 'local-twin',
    role: 'host',
    joinedAt: 1000,
    lastSeen: 1000,
  });
  const res = runMultiLanguageScript(state.sharedCode, state.sharedLanguageId);
  assert.equal(res.success, true);
  assert.deepEqual(res.stderr, []);
  assert.deepEqual(res.stdout, ['Mesh room proschool-mesh-01: 4 peers, checksum=10']);
});

test('Teams multi-channel creation, message scoping, and peer media flags sync cleanly', () => {
  const peer = {
    id: 'node-teams',
    name: 'Aram',
    fingerprint: 'PRO-9999-AAAA',
    transport: 'broadcast' as const,
    role: 'host' as const,
    joinedAt: 1000,
    lastSeen: 1000,
  };
  let state = createInitialCollabState('team-room', peer);
  assert.ok(state.channels.some((c) => c.id === 'ai-ml-lab'));

  state = applyCollabEvent(state, {
    eventId: 'ch-1',
    type: 'channel:create',
    channel: { id: 'rust-core', name: 'rust-core', topic: 'Zero-copy systems', kind: 'text' },
  });
  assert.ok(state.channels.some((c) => c.id === 'rust-core'));

  state = applyCollabEvent(state, {
    eventId: 'msg-ch-1',
    type: 'chat:message',
    message: {
      id: 'm-rust',
      channelId: 'rust-core',
      peerId: peer.id,
      peerName: peer.name,
      fingerprint: peer.fingerprint,
      text: 'Borrow checker verified!',
      kind: 'text',
      createdAt: 5000,
      reactions: {},
    },
  });
  const rustMsgs = state.messages.filter((m) => (m.channelId || 'general') === 'rust-core');
  assert.equal(rustMsgs.length, 1);

  state = applyCollabEvent(state, {
    eventId: 'media-1',
    type: 'peer:media',
    peerId: peer.id,
    micOn: true,
    camOn: true,
    screenSharing: true,
    handRaised: true,
  });
  assert.equal(state.peers[peer.id].micOn, true);
  assert.equal(state.peers[peer.id].screenSharing, true);
  assert.equal(state.peers[peer.id].handRaised, true);
});
