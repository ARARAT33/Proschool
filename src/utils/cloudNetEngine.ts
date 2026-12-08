export type NetworkProtocolMode = 'tls13-http2' | 'dns-recursive' | 'grpc-stream' | 'websocket';

export type PodStatus = 'RUNNING' | 'CRASHED' | 'TERMINATING' | 'RESTARTING';

export interface K8sPodNode {
  id: string;
  name: string;
  version: string;
  zone: string;
  status: PodStatus;
  cpuPercent: number;
  requestsServed: number;
}

export interface PacketWireFrame {
  step: number;
  src: string;
  dst: string;
  protocol: string;
  rttMs: number;
  summary: string;
  payloadHex: string;
}

export interface CloudTopologyState {
  protocolMode: NetworkProtocolMode;
  pods: K8sPodNode[];
  cacheEnabled: boolean;
  cacheHitRate: number;
  rateLimiterRps: number;
  dbPrimaryHealthy: boolean;
  dbReplicaLagMs: number;
  totalRequests: number;
  droppedRequests: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  rollingVersion: string;
  frames: PacketWireFrame[];
  eventLog: string[];
}

export function buildProtocolWireTrace(
  mode: NetworkProtocolMode,
  healthyPods: number,
  cacheHit: boolean,
  rateLimited: boolean
): PacketWireFrame[] {
  if (mode === 'dns-recursive') {
    return [
      {
        step: 1,
        src: 'Browser Stub',
        dst: '1.1.1.1 Resolver',
        protocol: 'DNS/UDP :53',
        rttMs: 2.4,
        summary: 'QUERY A/AAAA api.proschool.dev (RD=1)',
        payloadHex: '81 00 00 01 00 00 00 00  03 61 70 69 09 70 72 6f',
      },
      {
        step: 2,
        src: 'Resolver',
        dst: 'Root NS (.)',
        protocol: 'DNS Referral',
        rttMs: 6.1,
        summary: 'NS referral -> .dev TLD registry (DNSSEC RRSIG verified)',
        payloadHex: '84 00 00 01 00 00 00 02  03 64 65 76 00 00 02 00',
      },
      {
        step: 3,
        src: 'Resolver',
        dst: 'Authoritative Edge',
        protocol: 'DNS AAAA',
        rttMs: 4.8,
        summary: 'ANSWER Anycast IPv4 104.21.48.209 · TTL 300s',
        payloadHex: '85 80 00 01 00 01 00 00  68 15 30 d1 00 00 01 2c',
      },
    ];
  }

  if (mode === 'grpc-stream') {
    return [
      {
        step: 1,
        src: 'Client gRPC',
        dst: 'L7 Envoy Proxy',
        protocol: 'HTTP/2 HEADERS',
        rttMs: 3.2,
        summary: ':path=/proschool.JudgeService/RunBatch content-type=application/grpc',
        payloadHex: '00 00 24 01 04 00 00 00  01 82 86 41 8a 08 9d 5c',
      },
      {
        step: 2,
        src: 'Envoy Proxy',
        dst: healthyPods > 0 ? 'K8s Pod Mesh' : '503 Circuit Open',
        protocol: 'Protobuf DATA',
        rttMs: healthyPods > 0 ? 5.6 : 0.4,
        summary:
          healthyPods > 0
            ? `Stream Frame #1 (248 bytes Protobuf v3) routed across ${healthyPods} healthy pod(s)`
            : 'No healthy upstream endpoints — circuit breaker tripped',
        payloadHex: '00 00 00 00 f8 0a 10 70  72 6f 73 63 68 6f 6f 6c',
      },
      {
        step: 3,
        src: healthyPods > 0 ? 'K8s Pod' : 'Envoy Proxy',
        dst: 'Client gRPC',
        protocol: 'HTTP/2 TRAILER',
        rttMs: cacheHit ? 1.8 : 14.5,
        summary: rateLimited
          ? 'grpc-status: 8 (RESOURCE_EXHAUSTED)'
          : healthyPods > 0
            ? `grpc-status: 0 (OK) · ${cacheHit ? 'Redis Cache HIT' : 'PostgreSQL Indexed Read'}`
            : 'grpc-status: 14 (UNAVAILABLE)',
        payloadHex: '00 00 12 01 05 00 00 00  01 40 88 2c a8 35 12 00',
      },
    ];
  }

  if (mode === 'websocket') {
    return [
      {
        step: 1,
        src: 'Browser Client',
        dst: 'Anycast Edge',
        protocol: 'HTTP/1.1 101',
        rttMs: 4.1,
        summary: 'GET /mesh Upgrade: websocket · Sec-WebSocket-Key handshake',
        payloadHex: '47 45 54 20 2f 6d 65 73  68 20 55 70 67 72 61 64',
      },
      {
        step: 2,
        src: 'Anycast Edge',
        dst: 'K8s Pod Mesh',
        protocol: 'WS Frame 0x81',
        rttMs: 2.3,
        summary: 'Full-duplex masked binary/JSON CRDT delta frame (FIN=1)',
        payloadHex: '81 fe 00 4a 3a 9c 10 7f  7b 22 76 63 22 3a 31 7d',
      },
    ];
  }

  // Default: tls13-http2
  const dbTime = cacheHit ? 1.4 : 16.2;
  return [
    {
      step: 1,
      src: 'Client',
      dst: 'Edge TLS Terminator',
      protocol: 'TCP + TLS 1.3',
      rttMs: 5.4,
      summary: 'SYN + ClientHello (X25519 key_share) -> ServerHello + 1-RTT EncryptedExtensions',
      payloadHex: '16 03 01 00 f8 01 00 00  f4 03 03 9b 4a c2 19 e0',
    },
    {
      step: 2,
      src: 'WAF / RateLimiter',
      dst: 'L7 Ingress LB',
      protocol: 'HTTP/2 :443',
      rttMs: 1.9,
      summary: rateLimited
        ? 'HTTP/2 429 Too Many Requests — token bucket exhausted'
        : `HTTP/2 GET /v1/curriculum/rust -> forwarded to ${healthyPods} active pod(s)`,
      payloadHex: '00 00 1e 01 04 00 00 00  01 82 84 86 41 8a a1 b2',
    },
    {
      step: 3,
      src: healthyPods > 0 ? 'K8s App Pod' : 'L7 Ingress LB',
      dst: cacheHit ? 'Redis Cache' : 'PostgreSQL Primary',
      protocol: cacheHit ? 'RESP3' : 'PGWire v3',
      rttMs: healthyPods > 0 ? dbTime : 0.2,
      summary:
        healthyPods === 0
          ? '502 Bad Gateway (all replicas unavailable)'
          : cacheHit
            ? 'GET cache:rust:lessons -> HIT (0.4ms TTL 600s)'
            : 'SELECT * FROM lessons WHERE lang_id = $1 -> Index Scan (16.2ms)',
      payloadHex: cacheHit ? '2a 32 0d 0a 24 33 0d 0a  47 45 54' : '51 00 00 00 34 53 45 4c  45 43 54 20',
    },
  ];
}

export function createInitialTopologyState(): CloudTopologyState {
  const pods: K8sPodNode[] = [
    { id: 'pod-1', name: 'api-pod-7f9a', version: 'v2.4.0', zone: 'eu-west-2a', status: 'RUNNING', cpuPercent: 24, requestsServed: 120 },
    { id: 'pod-2', name: 'api-pod-3c1e', version: 'v2.4.0', zone: 'eu-west-2b', status: 'RUNNING', cpuPercent: 28, requestsServed: 118 },
    { id: 'pod-3', name: 'api-pod-9d4b', version: 'v2.4.0', zone: 'eu-west-2c', status: 'RUNNING', cpuPercent: 22, requestsServed: 114 },
  ];
  return {
    protocolMode: 'tls13-http2',
    pods,
    cacheEnabled: true,
    cacheHitRate: 92,
    rateLimiterRps: 200,
    dbPrimaryHealthy: true,
    dbReplicaLagMs: 4,
    totalRequests: 352,
    droppedRequests: 0,
    p50LatencyMs: 9.2,
    p95LatencyMs: 21.4,
    rollingVersion: 'v2.4.0',
    frames: buildProtocolWireTrace('tls13-http2', 3, true, false),
    eventLog: ['Cluster initialized: 3/3 Pods RUNNING in eu-west-2 multi-AZ mesh.'],
  };
}

export function simulateTrafficBurst(
  state: CloudTopologyState,
  burstSize: number
): CloudTopologyState {
  const healthyPods = state.pods.filter((p) => p.status === 'RUNNING');
  const cappedByLimiter = burstSize > state.rateLimiterRps ? burstSize - state.rateLimiterRps : 0;
  const acceptedCount = Math.max(0, burstSize - cappedByLimiter);

  if (healthyPods.length === 0 || !state.dbPrimaryHealthy) {
    const reason = !state.dbPrimaryHealthy ? 'PostgreSQL Primary unreachable' : '0/3 K8s Pods RUNNING';
    return {
      ...state,
      totalRequests: state.totalRequests + burstSize,
      droppedRequests: state.droppedRequests + burstSize,
      p50LatencyMs: 0,
      p95LatencyMs: 0,
      frames: buildProtocolWireTrace(state.protocolMode, healthyPods.length, false, false),
      eventLog: [`[503 ERROR] Burst of ${burstSize} req failed (${reason}).`, ...state.eventLog].slice(0, 8),
    };
  }

  const perPod = Math.floor(acceptedCount / healthyPods.length);
  const remainder = acceptedCount % healthyPods.length;
  let remUsed = 0;

  const nextPods = state.pods.map((pod) => {
    if (pod.status !== 'RUNNING') return { ...pod, cpuPercent: 0 };
    const extra = remUsed < remainder ? 1 : 0;
    if (extra) remUsed++;
    const delta = perPod + extra;
    const cpuBump = Math.min(96, Math.max(18, Math.round(22 + delta * 1.4)));
    return {
      ...pod,
      requestsServed: pod.requestsServed + delta,
      cpuPercent: cpuBump,
    };
  });

  const hitRatio = state.cacheEnabled ? state.cacheHitRate / 100 : 0;
  const cacheMissPenalty = (1 - hitRatio) * (24 + state.dbReplicaLagMs * 0.6);
  const saturationPenalty = healthyPods.length === 1 ? 19.5 : healthyPods.length === 2 ? 7.2 : 0;
  const p50 = Number((7.1 + cacheMissPenalty * 0.4 + saturationPenalty * 0.5).toFixed(1));
  const p95 = Number((14.8 + cacheMissPenalty * 1.3 + saturationPenalty).toFixed(1));

  return {
    ...state,
    pods: nextPods,
    totalRequests: state.totalRequests + burstSize,
    droppedRequests: state.droppedRequests + cappedByLimiter,
    p50LatencyMs: p50,
    p95LatencyMs: p95,
    frames: buildProtocolWireTrace(state.protocolMode, healthyPods.length, state.cacheEnabled, cappedByLimiter > 0),
    eventLog: [
      cappedByLimiter > 0
        ? `[429 RATE LIMIT] Processed ${acceptedCount}/${burstSize} req · throttled ${cappedByLimiter} req · P95 ${p95}ms.`
        : `[200 OK] Balanced ${acceptedCount} req across ${healthyPods.length} pod(s) · P50 ${p50}ms · P95 ${p95}ms.`,
      ...state.eventLog,
    ].slice(0, 8),
  };
}

export function injectTopologyFault(
  state: CloudTopologyState,
  fault: 'kill-pod-2' | 'toggle-cache' | 'db-lag' | 'rolling-deploy' | 'heal-all'
): CloudTopologyState {
  if (fault === 'kill-pod-2') {
    const nextPods = state.pods.map((p, idx) =>
      idx === 1 ? { ...p, status: 'CRASHED' as const, cpuPercent: 0 } : p
    );
    const healthyCount = nextPods.filter((p) => p.status === 'RUNNING').length;
    return {
      ...state,
      pods: nextPods,
      frames: buildProtocolWireTrace(state.protocolMode, healthyCount, state.cacheEnabled, false),
      eventLog: ['[CHAOS] Killed api-pod-3c1e — Envoy drained endpoint cleanly.', ...state.eventLog].slice(0, 8),
    };
  }

  if (fault === 'toggle-cache') {
    const nextCache = !state.cacheEnabled;
    const healthyCount = state.pods.filter((p) => p.status === 'RUNNING').length;
    return {
      ...state,
      cacheEnabled: nextCache,
      cacheHitRate: nextCache ? 92 : 0,
      p95LatencyMs: nextCache ? 21.4 : 46.8,
      frames: buildProtocolWireTrace(state.protocolMode, healthyCount, nextCache, false),
      eventLog: [
        nextCache
          ? '[CACHE] Redis Cluster restored (92% cache hit ratio).'
          : '[CHAOS] Redis Cache flushed/disabled — 100% read load hitting PostgreSQL!',
        ...state.eventLog,
      ].slice(0, 8),
    };
  }

  if (fault === 'db-lag') {
    const nextLag = state.dbReplicaLagMs > 10 ? 4 : 85;
    return {
      ...state,
      dbReplicaLagMs: nextLag,
      eventLog: [
        nextLag > 10
          ? `[WARN] PostgreSQL replica WAL lag spiked to ${nextLag}ms.`
          : `[DB] PostgreSQL WAL replication healthy (${nextLag}ms).`,
        ...state.eventLog,
      ].slice(0, 8),
    };
  }

  if (fault === 'rolling-deploy') {
    const nextVersion = state.rollingVersion === 'v2.4.0' ? 'v2.5.0-canary' : 'v2.6.0-ga';
    const nextPods = state.pods.map((p) => ({
      ...p,
      version: nextVersion,
      status: 'RUNNING' as const,
      cpuPercent: 30,
    }));
    return {
      ...state,
      rollingVersion: nextVersion,
      pods: nextPods,
      eventLog: [`[DEPLOY] Zero-downtime rolling rollout completed -> ${nextVersion}.`, ...state.eventLog].slice(0, 8),
    };
  }

  // heal-all
  const nextPods = state.pods.map((p) => ({
    ...p,
    status: 'RUNNING' as const,
    cpuPercent: Math.max(20, p.cpuPercent),
  }));
  return {
    ...state,
    pods: nextPods,
    cacheEnabled: true,
    cacheHitRate: 92,
    dbPrimaryHealthy: true,
    dbReplicaLagMs: 4,
    p50LatencyMs: 9.2,
    p95LatencyMs: 21.4,
    frames: buildProtocolWireTrace(state.protocolMode, nextPods.length, true, false),
    eventLog: ['[K8S] ReplicaSet reconciled 3/3 Pods RUNNING & Cache/DB nominal.', ...state.eventLog].slice(0, 8),
  };
}
