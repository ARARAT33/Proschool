import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProtocolWireTrace,
  createInitialTopologyState,
  injectTopologyFault,
  simulateTrafficBurst,
} from './cloudNetEngine';

test('Cloud topology initializes 3 healthy pods and routes bursts mathematically', () => {
  let state = createInitialTopologyState();
  assert.equal(state.pods.filter((p) => p.status === 'RUNNING').length, 3);

  state = simulateTrafficBurst(state, 30);
  assert.equal(state.totalRequests, 382);
  assert.equal(state.droppedRequests, 0);
  assert.ok(state.p95LatencyMs > 0);
});

test('Fault injection kills pod, degrades cache latency, and reconciles cleanly via K8s heal', () => {
  let state = createInitialTopologyState();
  state = injectTopologyFault(state, 'kill-pod-2');
  assert.equal(state.pods[1].status, 'CRASHED');

  state = injectTopologyFault(state, 'toggle-cache');
  assert.equal(state.cacheEnabled, false);
  const afterBurst = simulateTrafficBurst(state, 40);
  assert.ok(afterBurst.p95LatencyMs > 30);

  const healed = injectTopologyFault(afterBurst, 'heal-all');
  assert.equal(healed.pods.filter((p) => p.status === 'RUNNING').length, 3);
  assert.equal(healed.cacheEnabled, true);
});

test('Protocol wire tracer produces distinct DNS, TLS 1.3, gRPC, and WebSocket traces', () => {
  assert.equal(buildProtocolWireTrace('dns-recursive', 3, true, false)[0].protocol, 'DNS/UDP :53');
  assert.equal(buildProtocolWireTrace('tls13-http2', 3, true, false)[0].protocol, 'TCP + TLS 1.3');
  assert.equal(buildProtocolWireTrace('grpc-stream', 3, true, false)[0].protocol, 'HTTP/2 HEADERS');
  assert.equal(buildProtocolWireTrace('websocket', 3, true, false)[0].protocol, 'HTTP/1.1 101');
});
