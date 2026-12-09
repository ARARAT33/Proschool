export interface WorkerExecResult {
  success: boolean;
  stdout: string[];
  stderr: string[];
  durationMs: number;
  usedWebWorker: boolean;
}

/**
 * Executes JavaScript in an isolated browser Web Worker (NOT Cloudflare Workers)
 * with a strict timeout guard so infinite loops never freeze the UI.
 */
export async function runJavaScriptInBrowserWorker(
  code: string,
  timeoutMs = 2500
): Promise<WorkerExecResult> {
  const started = Date.now();
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return {
      success: false,
      stdout: [],
      stderr: ['Browser Web Workers unavailable in current environment.'],
      durationMs: Date.now() - started,
      usedWebWorker: false,
    };
  }

  const workerSource = `
    self.onmessage = function(ev) {
      const logs = [];
      const errors = [];
      const customConsole = {
        log: (...args) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
        warn: (...args) => logs.push('[warn] ' + args.map(String).join(' ')),
        error: (...args) => errors.push(args.map(String).join(' ')),
      };
      try {
        const fn = new Function('console', ev.data);
        fn(customConsole);
        self.postMessage({ ok: errors.length === 0, stdout: logs, stderr: errors });
      } catch (err) {
        self.postMessage({ ok: false, stdout: logs, stderr: [String(err && err.message ? err.message : err)] });
      }
    };
  `;

  const blob = new Blob([workerSource], { type: 'application/javascript' });
  const blobUrl = URL.createObjectURL(blob);

  return new Promise((resolve) => {
    const worker = new Worker(blobUrl);
    let settled = false;

    const finish = (res: WorkerExecResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
      resolve(res);
    };

    const timer = setTimeout(() => {
      finish({
        success: false,
        stdout: [],
        stderr: [`Execution aborted after ${timeoutMs}ms timeout inside Web Worker.`],
        durationMs: Date.now() - started,
        usedWebWorker: true,
      });
    }, timeoutMs);

    worker.onmessage = (ev) => {
      const payload = ev.data as { ok: boolean; stdout: string[]; stderr: string[] };
      finish({
        success: payload.ok,
        stdout: payload.stdout ?? [],
        stderr: payload.stderr ?? [],
        durationMs: Date.now() - started,
        usedWebWorker: true,
      });
    };

    worker.onerror = (ev) => {
      finish({
        success: false,
        stdout: [],
        stderr: [ev.message || 'Web Worker runtime error'],
        durationMs: Date.now() - started,
        usedWebWorker: true,
      });
    };

    worker.postMessage(code);
  });
}
