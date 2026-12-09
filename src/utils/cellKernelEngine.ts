export type CellKernelState = 'READY' | 'RUNNING' | 'BLOCKED_IPC' | 'SLEEPING' | 'FAULT';

export interface KernelCell {
  cid: number;
  name: string;
  ring: 0 | 1 | 3;
  priority: number;
  state: CellKernelState;
  cpuTicks: number;
  memoryKb: number;
  capabilities: string[];
  mailbox: KernelIpcMessage[];
}

export interface KernelIpcMessage {
  id: string;
  fromCid: number;
  toCid: number;
  opcode: string;
  payload: string;
  tick: number;
}

export interface CellKernelSnapshot {
  tick: number;
  activeCid: number | null;
  totalMemoryKb: number;
  cells: KernelCell[];
  syscallLog: string[];
}

export function createInitialCellKernel(): CellKernelSnapshot {
  return {
    tick: 0,
    activeCid: 1,
    totalMemoryKb: 65536,
    cells: [
      {
        cid: 1,
        name: 'cell-init-supervisor',
        ring: 0,
        priority: 10,
        state: 'RUNNING',
        cpuTicks: 4,
        memoryKb: 1024,
        capabilities: ['CAP_SYS_SPAWN', 'CAP_IRQ_ROUTE', 'CAP_MEM_MAP'],
        mailbox: [],
      },
      {
        cid: 2,
        name: 'cell-vfs-blockstore',
        ring: 1,
        priority: 8,
        state: 'READY',
        cpuTicks: 2,
        memoryKb: 2048,
        capabilities: ['CAP_IO_READ', 'CAP_IO_WRITE', 'CAP_IPC_SEND'],
        mailbox: [],
      },
      {
        cid: 3,
        name: 'cell-net-webrtc-bus',
        ring: 1,
        priority: 7,
        state: 'READY',
        cpuTicks: 1,
        memoryKb: 1536,
        capabilities: ['CAP_NET_MESH', 'CAP_IPC_SEND'],
        mailbox: [],
      },
      {
        cid: 4,
        name: 'cell-user-sandbox',
        ring: 3,
        priority: 4,
        state: 'READY',
        cpuTicks: 0,
        memoryKb: 4096,
        capabilities: ['CAP_IPC_SEND'],
        mailbox: [],
      },
    ],
    syscallLog: [
      '[tick 0000] AWE OS CellKernel v2.4 booted · deterministic ring-isolated scheduler ready',
      '[tick 0000] CID=1 (cell-init-supervisor) mapped 1024 KB page table @ ring 0',
    ],
  };
}

export function stepCellKernelScheduler(snapshot: CellKernelSnapshot): CellKernelSnapshot {
  const nextTick = snapshot.tick + 1;
  const cells = snapshot.cells.map((c) => ({ ...c, mailbox: [...c.mailbox] }));

  // Wake any BLOCKED_IPC cells that now have incoming messages in their mailbox
  for (const c of cells) {
    if (c.state === 'BLOCKED_IPC' && c.mailbox.length > 0) {
      c.state = 'READY';
    }
  }

  const runnable = cells
    .filter((c) => c.state === 'RUNNING' || c.state === 'READY')
    .sort((a, b) => {
      // Round-robin fairness biased by priority minus executed ticks % 4
      const scoreA = a.priority - (a.cpuTicks % 4) + (a.cid === snapshot.activeCid ? -1 : 0);
      const scoreB = b.priority - (b.cpuTicks % 4) + (b.cid === snapshot.activeCid ? -1 : 0);
      return scoreB - scoreA || a.cid - b.cid;
    });

  for (const c of cells) {
    if (c.state === 'RUNNING') c.state = 'READY';
  }

  const chosen = runnable[0] ?? null;
  const logs = [...snapshot.syscallLog];

  if (chosen) {
    chosen.state = 'RUNNING';
    chosen.cpuTicks += 1;
    let ipcNote = '';
    if (chosen.mailbox.length > 0) {
      const msg = chosen.mailbox.shift()!;
      ipcNote = ` · consumed IPC(${msg.opcode} from CID=${msg.fromCid})`;
    }
    logs.push(
      `[tick ${String(nextTick).padStart(4, '0')}] sched_dispatch CID=${chosen.cid} (${chosen.name}, ring=${chosen.ring})${ipcNote}`
    );
  } else {
    logs.push(`[tick ${String(nextTick).padStart(4, '0')}] cpu_idle (WFI)`);
  }

  return {
    ...snapshot,
    tick: nextTick,
    activeCid: chosen ? chosen.cid : null,
    cells,
    syscallLog: logs.slice(-28),
  };
}

export function spawnKernelCell(
  snapshot: CellKernelSnapshot,
  name: string,
  ring: 0 | 1 | 3,
  memoryKb = 1024,
  capabilities: string[] = ['CAP_IPC_SEND']
): CellKernelSnapshot {
  const cleanName = name.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 32) || 'cell-worker';
  const maxCid = snapshot.cells.reduce((m, c) => Math.max(m, c.cid), 0);
  const newCid = maxCid + 1;
  const nextTick = snapshot.tick + 1;
  const newCell: KernelCell = {
    cid: newCid,
    name: cleanName,
    ring,
    priority: ring === 0 ? 9 : ring === 1 ? 6 : 4,
    state: 'READY',
    cpuTicks: 0,
    memoryKb: Math.max(256, Math.min(16384, memoryKb)),
    capabilities,
    mailbox: [],
  };
  return {
    ...snapshot,
    tick: nextTick,
    cells: [...snapshot.cells, newCell],
    syscallLog: [
      ...snapshot.syscallLog,
      `[tick ${String(nextTick).padStart(4, '0')}] sys_cell_spawn CID=${newCid} (${cleanName}, ring=${ring}, mem=${newCell.memoryKb}KB)`,
    ].slice(-28),
  };
}

export function sendKernelCellIpc(
  snapshot: CellKernelSnapshot,
  fromCid: number,
  toCid: number,
  opcode: string,
  payload: string
): { snapshot: CellKernelSnapshot; ok: boolean; error?: string } {
  const sender = snapshot.cells.find((c) => c.cid === fromCid);
  const receiver = snapshot.cells.find((c) => c.cid === toCid);
  const nextTick = snapshot.tick + 1;

  if (!sender || !receiver) {
    return { snapshot, ok: false, error: 'Invalid source or destination Cell ID.' };
  }
  if (!sender.capabilities.includes('CAP_IPC_SEND') && sender.ring !== 0) {
    return {
      ok: false,
      error: `EACCES: CID=${fromCid} lacks CAP_IPC_SEND capability token.`,
      snapshot: {
        ...snapshot,
        tick: nextTick,
        syscallLog: [
          ...snapshot.syscallLog,
          `[tick ${String(nextTick).padStart(4, '0')}] EACCES CID=${fromCid} -> CID=${toCid} denied (missing CAP_IPC_SEND)`,
        ].slice(-28),
      },
    };
  }

  const msg: KernelIpcMessage = {
    id: `ipc-${nextTick}-${fromCid}-${toCid}`,
    fromCid,
    toCid,
    opcode: opcode.trim() || 'CELL_PING',
    payload: payload.trim() || '{}',
    tick: nextTick,
  };

  const cells = snapshot.cells.map((c) =>
    c.cid === toCid
      ? {
          ...c,
          state: c.state === 'BLOCKED_IPC' ? ('READY' as const) : c.state,
          mailbox: [...c.mailbox, msg],
        }
      : c
  );

  return {
    ok: true,
    snapshot: {
      ...snapshot,
      tick: nextTick,
      cells,
      syscallLog: [
        ...snapshot.syscallLog,
        `[tick ${String(nextTick).padStart(4, '0')}] sys_ipc_send CID=${fromCid} -> CID=${toCid} [${msg.opcode}] (${msg.payload.length}B)`,
      ].slice(-28),
    },
  };
}
