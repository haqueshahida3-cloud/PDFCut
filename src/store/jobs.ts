// Background job queue. Every heavy task runs as a job: it executes off the UI thread (ctx.work runs in a
// Web Worker) and reports progress, ETA, pause/resume and cancel. Failed jobs can be retried, and every
// finished job is written to the operation history.
import { create } from 'zustand';
import PdfWorker from '../workers/pdf.worker.ts?worker';
import { errMessage, log, uid } from '../lib/util';
import { recordHistory } from './history';

export type JobStatus = 'queued' | 'running' | 'paused' | 'done' | 'error' | 'cancelled';

export interface Job {
  id: string;
  title: string;
  status: JobStatus;
  progress: number;
  message: string;
  createdAt: number;
  startedAt?: number;
  finishedAt?: number;
  eta?: number;
  error?: string;
  /**
   * Automatic, short-lived work that belongs to the screen that started it (page analysis, reading
   * form fields). The tool reports it inline, so the background dock leaves it out once it succeeds.
   */
  quiet?: boolean;
}

export interface JobCtx {
  report(progress: number, message?: string): void;
  checkpoint(): Promise<void>;
  signal: AbortSignal;
  work<T>(op: string, payload: unknown): Promise<T>;
}

export type Runner<T> = (ctx: JobCtx) => Promise<T>;

interface Internal {
  paused: boolean;
  waiters: Array<() => void>;
  ctl: AbortController;
  workers: Set<Worker>;
  lastReport: number;
  started: number;
  runner: Runner<unknown>;
  run: () => Promise<unknown>;
  resolve: (v: unknown) => void;
  reject: (e: unknown) => void;
}

interface JobsState {
  jobs: Job[];
  queuePaused: boolean;
}

export const useJobs = create<JobsState>(() => ({ jobs: [], queuePaused: false }));

const internals = new Map<string, Internal>();
/** Runners of recently failed jobs, kept so the user can retry them in this session. */
const failedRunners = new Map<string, Runner<unknown>>();
const MAX_FAILED = 20;
const queue: string[] = [];
let running: string | null = null;

function patch(id: string, p: Partial<Job>): void {
  useJobs.setState((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...p } : j)) }));
}

function abortError(): Error {
  const e = new Error('Cancelled');
  e.name = 'AbortError';
  return e;
}

function reportJob(id: string, progress: number, message?: string): void {
  const it = internals.get(id);
  if (!it) return;
  const now = performance.now();
  if (progress < 1 && now - it.lastReport < 100) return;
  it.lastReport = now;
  const p = Math.min(1, Math.max(0, progress));
  const elapsed = Date.now() - it.started;
  const eta = p > 0.03 ? (elapsed / p) * (1 - p) : undefined;
  patch(id, { progress: p, message: message ?? '', eta });
}

// One long-lived worker is reused for every background operation. Jobs run one at a time, so a
// single worker is enough; reusing it avoids re-parsing pdf.js, pdf-lib and the OCR/PDF helpers on
// every click, which was the main source of long freezes during conversion. The worker is retired
// after a short idle period so a large document is not kept in memory forever.
let sharedWorker: Worker | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
let requestSeq = 0;

function clearIdleTimer(): void {
  if (idleTimer !== null) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
}

function retireWorker(worker = sharedWorker): void {
  clearIdleTimer();
  if (sharedWorker === worker) sharedWorker = null;
  worker?.terminate();
}

function workerInstance(): Worker {
  clearIdleTimer();
  if (!sharedWorker) sharedWorker = new PdfWorker();
  return sharedWorker;
}

function scheduleWorkerRetirement(): void {
  clearIdleTimer();
  idleTimer = setTimeout(() => retireWorker(), 20_000);
}

/**
 * Starts the background worker after the first paint, so opening a tool or converting a file does
 * not pay the worker startup cost at click time. It is best-effort: the worker is created lazily
 * anyway if this is skipped or killed by the idle timer.
 */
export function warmPdfWorker(): void {
  if (sharedWorker) return;
  const worker = workerInstance();
  // The response is intentionally ignored; this only evaluates the worker's modules.
  worker.postMessage({ id: 0, op: 'ping', payload: null });
  scheduleWorkerRetirement();
}

/**
 * Sends a real round-trip to the shared worker. Used by the packaged smoke test to prove that the
 * code-split worker file loads and answers inside the installed app, not just that the shell mounts.
 */
export function pingPdfWorker(timeoutMs = 10_000): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const worker = workerInstance();
    const requestId = ++requestSeq;
    let settled = false;
    const onMessage = (e: MessageEvent): void => {
      const m = e.data as { id?: number; type?: string; result?: number; message?: string };
      if (m.id !== requestId) return;
      if (m.type === 'done') finish();
      else if (m.type === 'error') finish(new Error(m.message ?? 'Background worker failed'));
    };
    const onError = (ev: Event): void => finish(new Error((ev as ErrorEvent).message || 'Background worker failed'));
    const finish = (error?: Error): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      if (error) reject(error);
      else {
        scheduleWorkerRetirement();
        resolve(requestId);
      }
    };
    const timer = setTimeout(() => finish(new Error('Background worker did not respond')), timeoutMs);
    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    worker.postMessage({ id: requestId, op: 'ping', payload: null });
  });
}

function callWorker<T>(id: string, op: string, payload: unknown): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const it = internals.get(id);
    if (!it || it.ctl.signal.aborted) {
      reject(abortError());
      return;
    }
    const worker = workerInstance();
    const requestId = ++requestSeq;
    it.workers.add(worker);
    let settled = false;
    const cleanup = (retire: boolean): void => {
      if (settled) return;
      settled = true;
      it.workers.delete(worker);
      it.ctl.signal.removeEventListener('abort', onAbort);
      worker.onmessage = null;
      worker.onerror = null;
      if (retire) retireWorker(worker);
      else {
        // A paused worker must not stay paused for the next job.
        worker.postMessage({ type: 'resume' });
        scheduleWorkerRetirement();
      }
    };
    const onAbort = (): void => {
      cleanup(true);
      reject(abortError());
    };
    it.ctl.signal.addEventListener('abort', onAbort);
    worker.onmessage = (e: MessageEvent) => {
      const m = e.data as { id?: number; type: string; progress?: number; message?: string; result?: T };
      if (m.id !== requestId) return;
      if (m.type === 'progress') reportJob(id, m.progress ?? 0, m.message);
      else if (m.type === 'done') {
        cleanup(false);
        resolve(m.result as T);
      } else if (m.type === 'error') {
        cleanup(false);
        reject(new Error(m.message ?? 'Operation failed'));
      }
    };
    worker.onerror = (ev: ErrorEvent) => {
      cleanup(true);
      reject(new Error(ev.message || 'Background worker failed (possibly out of memory)'));
    };
    if (it.paused) worker.postMessage({ type: 'pause' });
    else worker.postMessage({ type: 'resume' });
    worker.postMessage({ id: requestId, op, payload });
  });
}

function makeCtx(id: string): JobCtx {
  const it = internals.get(id);
  if (!it) throw new Error('Job is not active');
  return {
    signal: it.ctl.signal,
    report: (progress, message) => reportJob(id, progress, message),
    checkpoint: () => {
      if (it.ctl.signal.aborted) return Promise.reject(abortError());
      if (!it.paused) return Promise.resolve();
      return new Promise<void>((resolve) => it.waiters.push(resolve));
    },
    work: <T,>(op: string, payload: unknown) => callWorker<T>(id, op, payload),
  };
}

function pump(): void {
  if (running !== null || useJobs.getState().queuePaused) return;
  const id = queue.shift();
  if (id === undefined) return;
  const it = internals.get(id);
  if (!it) {
    pump();
    return;
  }
  running = id;
  it.started = Date.now();
  patch(id, { status: 'running', startedAt: it.started });
  Promise.resolve()
    .then(() => it.run())
    .then(
      (value) => finish(id, 'done', value),
      (err: unknown) => {
        const cancelled = err instanceof Error && err.name === 'AbortError';
        finish(id, cancelled ? 'cancelled' : 'error', undefined, err);
      },
    );
}

function finish(id: string, status: 'done' | 'error' | 'cancelled', value?: unknown, err?: unknown): void {
  const it = internals.get(id);
  internals.delete(id);
  running = null;
  const job = useJobs.getState().jobs.find((j) => j.id === id);
  const finishedAt = Date.now();
  if (status === 'done') {
    patch(id, { status, progress: 1, finishedAt, eta: undefined, message: '' });
    it?.resolve(value);
  } else {
    if (status === 'error') {
      log('error', `Job "${job?.title ?? id}" failed: ${errMessage(err)}`);
      if (it) failedRunners.set(id, it.runner);
      if (failedRunners.size > MAX_FAILED) {
        const oldest = failedRunners.keys().next().value;
        if (oldest !== undefined) failedRunners.delete(oldest);
      }
    }
    patch(id, {
      status,
      finishedAt,
      eta: undefined,
      error: status === 'error' ? errMessage(err) : undefined,
    });
    it?.reject(err ?? abortError());
  }
  recordHistory({
    id,
    title: job?.title ?? id,
    status,
    startedAt: job?.startedAt ?? job?.createdAt ?? finishedAt,
    finishedAt,
    error: status === 'error' ? errMessage(err) : undefined,
  });
  pump();
}

/** Queues a job. The returned promise settles when the job finishes, fails or is cancelled. */
export function enqueue<T>(title: string, runner: Runner<T>, options?: { quiet?: boolean }): { id: string; promise: Promise<T> } {
  const id = uid();
  const job: Job = { id, title, status: 'queued', progress: 0, message: '', createdAt: Date.now(), quiet: options?.quiet };
  useJobs.setState((s) => ({ jobs: [job, ...s.jobs].slice(0, 60) }));
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  promise.catch(() => undefined);
  const erased = runner as Runner<unknown>;
  internals.set(id, {
    paused: false,
    waiters: [],
    ctl: new AbortController(),
    workers: new Set(),
    lastReport: 0,
    started: 0,
    runner: erased,
    run: () => erased(makeCtx(id)),
    resolve: resolve as (v: unknown) => void,
    reject,
  });
  queue.push(id);
  pump();
  return { id, promise };
}

/** Re-queues a failed job with the same runner. Returns the new job id, or null when it cannot be retried. */
export function retryJob(id: string): string | null {
  const job = useJobs.getState().jobs.find((j) => j.id === id);
  const runner = failedRunners.get(id);
  if (!job || !runner) return null;
  failedRunners.delete(id);
  const next = enqueue(job.title, runner, { quiet: job.quiet });
  return next.id;
}

export function canRetry(id: string): boolean {
  return failedRunners.has(id);
}

export function pauseJob(id: string): void {
  const it = internals.get(id);
  if (!it || it.paused) return;
  it.paused = true;
  it.workers.forEach((w) => w.postMessage({ type: 'pause' }));
  patch(id, { status: 'paused' });
}

export function resumeJob(id: string): void {
  const it = internals.get(id);
  if (!it || !it.paused) return;
  it.paused = false;
  it.workers.forEach((w) => w.postMessage({ type: 'resume' }));
  it.waiters.splice(0).forEach((r) => r());
  patch(id, { status: 'running' });
}

export function cancelJob(id: string): void {
  const it = internals.get(id);
  const qi = queue.indexOf(id);
  if (qi >= 0) {
    queue.splice(qi, 1);
    internals.delete(id);
    it?.reject(abortError());
    patch(id, { status: 'cancelled', finishedAt: Date.now() });
    recordHistory({
      id,
      title: useJobs.getState().jobs.find((j) => j.id === id)?.title ?? id,
      status: 'cancelled',
      startedAt: Date.now(),
      finishedAt: Date.now(),
    });
    return;
  }
  if (!it) return;
  it.ctl.abort();
  it.waiters.splice(0).forEach((r) => r());
}

export function setQueuePaused(paused: boolean): void {
  useJobs.setState({ queuePaused: paused });
  if (!paused) pump();
}

export function clearFinishedJobs(): void {
  useJobs.setState((s) => ({
    jobs: s.jobs.filter((j) => j.status === 'queued' || j.status === 'running' || j.status === 'paused'),
  }));
}
