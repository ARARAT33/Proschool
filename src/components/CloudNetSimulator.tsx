import {
  Activity,
  Cpu,
  Database,
  Flame,
  Globe,
  RefreshCw,
  Rocket,
  Send,
  Server,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import {
  buildProtocolWireTrace,
  createInitialTopologyState,
  injectTopologyFault,
  simulateTrafficBurst,
  type CloudTopologyState,
  type NetworkProtocolMode,
} from '../utils/cloudNetEngine';

const PROTOCOL_OPTIONS: { id: NetworkProtocolMode; label: string; port: string }[] = [
  { id: 'tls13-http2', label: 'TLS 1.3 + HTTP/2', port: ':443' },
  { id: 'dns-recursive', label: 'DNS Recursive', port: ':53' },
  { id: 'grpc-stream', label: 'gRPC Stream', port: ':50051' },
  { id: 'websocket', label: 'WebSocket 101', port: ':443/ws' },
];

export function CloudNetSimulator() {
  const [topology, setTopology] = useState<CloudTopologyState>(createInitialTopologyState);
  const [selectedFrameIdx, setSelectedFrameIdx] = useState<number>(0);

  const healthyCount = topology.pods.filter((p) => p.status === 'RUNNING').length;
  const activeFrame = topology.frames[selectedFrameIdx] ?? topology.frames[0];

  const handleModeChange = (mode: NetworkProtocolMode) => {
    setSelectedFrameIdx(0);
    setTopology((prev) => {
      const running = prev.pods.filter((p) => p.status === 'RUNNING').length;
      return {
        ...prev,
        protocolMode: mode,
        frames: buildProtocolWireTrace(mode, running, prev.cacheEnabled, false),
        eventLog: [`[WIRE] Switched packet inspector to ${mode.toUpperCase()}.`, ...prev.eventLog].slice(0, 8),
      };
    });
  };

  const handleBurst = (size: number) => {
    setSelectedFrameIdx(0);
    setTopology((prev) => simulateTrafficBurst(prev, size));
  };

  const handleFault = (
    fault: 'kill-pod-2' | 'toggle-cache' | 'db-lag' | 'rolling-deploy' | 'heal-all'
  ) => {
    setTopology((prev) => injectTopologyFault(prev, fault));
  };

  const handleReset = () => {
    setSelectedFrameIdx(0);
    setTopology(createInitialTopologyState());
  };

  return (
    <div className="space-y-6">
      {/* Control Deck & Protocol Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-1.5">
          {PROTOCOL_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleModeChange(opt.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                topology.protocolMode === opt.id
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
              }`}
            >
              <span>{opt.label}</span>
              <span className="font-mono text-[10px] opacity-80">{opt.port}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleBurst(24)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Send 24-Req Burst</span>
          </button>
          <button
            type="button"
            onClick={() => handleBurst(260)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/60 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 whitespace-nowrap shrink-0"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>Spike 260-Req (Test 429)</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reset Cluster</span>
          </button>
        </div>
      </div>

      {/* Deterministic Telemetry Strip */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-5 sm:divide-x sm:divide-y-0 dark:border-slate-800 dark:divide-slate-800 dark:bg-slate-900">
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Healthy Pods</div>
          <div className="mt-1 font-display text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {healthyCount} / {topology.pods.length}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Requests</div>
          <div className="mt-1 font-display text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {topology.totalRequests.toLocaleString('en-US')}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Dropped / 429</div>
          <div
            className={`mt-1 font-display text-xl font-bold tabular-nums ${
              topology.droppedRequests > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {topology.droppedRequests.toLocaleString('en-US')}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">P50 / P95 Latency</div>
          <div className="mt-1 font-display text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {topology.p50LatencyMs}ms / {topology.p95LatencyMs}ms
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Redis Cache Hit</div>
          <div
            className={`mt-1 font-display text-xl font-bold tabular-nums ${
              topology.cacheEnabled
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {topology.cacheEnabled ? `${topology.cacheHitRate}%` : 'BYPASSED (0%)'}
          </div>
        </div>
      </div>

      {/* Main Architecture Topology + Chaos Controls */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Interactive Topology Map */}
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Cloud Mesh &amp; Kubernetes Data Plane
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Active Release: <span className="font-mono font-semibold">{topology.rollingVersion}</span> · Rate Limit: {topology.rateLimiterRps} req/burst
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {healthyCount === 3 ? 'NOMINAL MESH' : healthyCount === 0 ? '503 OUTAGE' : 'DEGRADED QUORUM'}
            </span>
          </div>

          {/* Pipeline Tiers */}
          <div className="grid gap-3 md:grid-cols-12">
            {/* Edge Tier */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 md:col-span-3 dark:border-slate-800 dark:bg-slate-950">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                <Globe className="h-4 w-4 text-sky-600" />
                <span>Edge &amp; DNS</span>
              </div>
              <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                <div>104.21.48.209 Anycast</div>
                <div>TLS 1.3 X25519</div>
                <div>HTTP/2 + ALPN</div>
              </div>
            </div>

            {/* Ingress LB + WAF Tier */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 md:col-span-3 dark:border-slate-800 dark:bg-slate-950">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>WAF &amp; Envoy LB</span>
              </div>
              <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                <div>Round-Robin L7</div>
                <div>Token Bucket: {topology.rateLimiterRps}/s</div>
                <div>Upstreams: {healthyCount} ready</div>
              </div>
            </div>

            {/* Kubernetes ReplicaSet Pods */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 md:col-span-6 dark:border-slate-800 dark:bg-slate-950">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white">
                <span className="inline-flex items-center gap-1.5">
                  <Server className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Kubernetes Deployment (3 Replicas)</span>
                </span>
                <span className="font-mono text-[10px] text-slate-500">multi-az</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {topology.pods.map((pod) => {
                  const isRunning = pod.status === 'RUNNING';
                  return (
                    <div
                      key={pod.id}
                      className={`rounded-md border p-2.5 text-[11px] ${
                        isRunning
                          ? 'border-emerald-500/40 bg-white dark:bg-slate-900'
                          : 'border-rose-500/60 bg-rose-50 dark:bg-rose-950/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 font-mono text-[10px] font-semibold text-slate-900 dark:text-white">
                        <span className="truncate">{pod.name}</span>
                        <span
                          className={
                            isRunning
                              ? 'text-emerald-700 dark:text-emerald-400 shrink-0'
                              : 'text-rose-600 dark:text-rose-400 shrink-0'
                          }
                        >
                          {pod.status === 'RUNNING' ? 'UP' : 'DOWN'}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                        <span className="whitespace-nowrap">{pod.zone}</span>
                        <span className="tabular-nums whitespace-nowrap">{pod.cpuPercent}% CPU</span>
                      </div>
                      <div className="mt-1 font-mono text-[10px] tabular-nums text-slate-600 dark:text-slate-300">
                        {pod.requestsServed} reqs · {pod.version}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Storage & Cache Layer */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div
              className={`rounded-lg border p-3.5 ${
                topology.cacheEnabled
                  ? 'border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : 'border-rose-500/50 bg-rose-50/40 dark:bg-rose-950/20'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white">
                <span className="inline-flex items-center gap-1.5">
                  <Cpu className="h-4 w-4 text-emerald-600" />
                  <span>Redis Cluster (RESP3 In-Memory)</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums">
                  {topology.cacheEnabled ? 'ONLINE · 0.4ms' : 'FLUSHED'}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                {topology.cacheEnabled
                  ? 'Absorbing 92% of curriculum read traffic before hitting primary storage.'
                  : 'Bypassed — 100% read queries escalating directly to PostgreSQL index scans.'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white">
                <span className="inline-flex items-center gap-1.5">
                  <Database className="h-4 w-4 text-sky-600" />
                  <span>PostgreSQL 17 Primary + Standby</span>
                </span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    topology.dbReplicaLagMs > 20
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  WAL Lag: {topology.dbReplicaLagMs}ms
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                Streaming WAL replication active across primary write node and read replica.
              </p>
            </div>
          </div>

          {/* Chaos Fault Injection Toolbar */}
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="mb-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
              Chaos Engineering &amp; Kubernetes Control Actions
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleFault('kill-pod-2')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
              >
                <Flame className="h-3.5 w-3.5" />
                <span>Kill Pod-2</span>
              </button>
              <button
                type="button"
                onClick={() => handleFault('toggle-cache')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-amber-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                <span>{topology.cacheEnabled ? 'Flush / Disable Cache' : 'Restore Redis Cache'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleFault('db-lag')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-amber-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <Activity className="h-3.5 w-3.5 text-amber-600" />
                <span>{topology.dbReplicaLagMs > 20 ? 'Normalize WAL Lag' : 'Spike DB WAL Lag'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleFault('rolling-deploy')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <Rocket className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>Rolling Canary Deploy</span>
              </button>
              <button
                type="button"
                onClick={() => handleFault('heal-all')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Reconcile K8s Mesh</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Wire Frame Inspector + Cluster Event Log */}
        <div className="space-y-5 lg:col-span-4">
          {/* Decoded Wire Inspector */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Wire Packet Frame Inspector
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Select a hop to inspect protocol headers and raw frame bytes.
            </p>

            <div className="mt-3 space-y-2">
              {topology.frames.map((frame, idx) => (
                <button
                  key={`${frame.step}-${frame.protocol}`}
                  type="button"
                  onClick={() => setSelectedFrameIdx(idx)}
                  className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                    selectedFrameIdx === idx
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-950'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-900 dark:text-white">
                    <span>
                      #{frame.step} {frame.src} → {frame.dst}
                    </span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {frame.rttMs}ms
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    {frame.protocol}
                  </div>
                </button>
              ))}
            </div>

            {activeFrame && (
              <div className="mt-3 rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
                <div className="text-slate-400">Decoded Frame Summary:</div>
                <div className="mt-0.5 text-white">{activeFrame.summary}</div>
                <div className="mt-2 text-slate-400">Hex Payload Wire Slice:</div>
                <div className="mt-0.5 break-all text-emerald-300">{activeFrame.payloadHex}</div>
              </div>
            )}
          </div>

          {/* Cluster Event Stream */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-2.5 font-display text-sm font-bold text-slate-900 dark:text-white">
              Control Plane Event Log
            </h3>
            <ul className="space-y-1.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
              {topology.eventLog.map((entry, idx) => (
                <li
                  key={`${idx}-${entry.slice(0, 18)}`}
                  className="rounded border border-slate-100 bg-slate-50 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-950"
                >
                  {entry}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
