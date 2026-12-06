/**
 * The autosave queue for the rating form (docs/SPEC.md > Rating form): every tap is queued and sent one
 * request at a time; a newer value for the same item replaces a waiting one; a failed send is retried with
 * backoff (1 s, 2 s, 4 s ... up to 30 s) until it works or the server says it never will.
 * No React and no browser APIs, so it is unit-tested with fake timers. Each send also clears its change from
 * the phone's draft (drafts.ts), so the queue itself keeps nothing that would be lost.
 */

export type SendResult = { ok: true } | { ok: false; error: string; final?: boolean };
export type Send = () => Promise<SendResult>;

export type QueueStatus =
  | { kind: "saved" }
  | { kind: "saving"; pending: number }
  | { kind: "retrying"; pending: number; error: string }
  | { kind: "stopped"; error: string };

const MAX_DELAY_MS = 30_000;

export class SaveQueue {
  private order: string[] = [];
  private jobs = new Map<string, Send>();
  private running = false;
  private failures = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private stopped: string | null = null;
  private waiters: ((ok: boolean) => void)[] = [];

  constructor(
    private readonly onStatus: (s: QueueStatus) => void = () => {},
    // Wrapped: browsers refuse setTimeout called as a method of another object ("Illegal invocation").
    private readonly schedule: (fn: () => void, ms: number) => ReturnType<typeof setTimeout> = (fn, ms) =>
      setTimeout(fn, ms),
  ) {}

  /** Queue a save under a key ("item:7", "comment"). A waiting save with the same key is replaced. */
  put(key: string, send: Send): void {
    if (this.stopped) return;
    if (!this.jobs.has(key)) this.order.push(key);
    this.jobs.set(key, send);
    this.emit();
    void this.pump();
  }

  get pending(): number {
    return this.order.length;
  }

  /** Back online: stop waiting out the backoff and send now. */
  retryNow(): void {
    if (!this.timer) return;
    clearTimeout(this.timer);
    this.timer = null;
    this.failures = 0;
    void this.pump();
  }

  /** Resolves true once everything queued is saved, false if the queue stopped for good. Retries now. */
  flush(): Promise<boolean> {
    if (this.stopped) return Promise.resolve(false);
    if (!this.order.length && !this.running) return Promise.resolve(true);
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
      void this.pump();
    }
    return new Promise((resolve) => this.waiters.push(resolve));
  }

  private emit(error?: string) {
    if (this.stopped) this.onStatus({ kind: "stopped", error: this.stopped });
    else if (!this.order.length) this.onStatus({ kind: "saved" });
    else if (error) this.onStatus({ kind: "retrying", pending: this.order.length, error });
    else this.onStatus({ kind: "saving", pending: this.order.length });
  }

  private settle(ok: boolean) {
    const w = this.waiters;
    this.waiters = [];
    for (const resolve of w) resolve(ok);
  }

  private async pump(): Promise<void> {
    if (this.running || this.timer || this.stopped) return;
    const key = this.order[0];
    if (key === undefined) {
      this.settle(true);
      return;
    }
    const send = this.jobs.get(key)!;
    this.running = true;
    let result: SendResult;
    try {
      result = await send();
    } catch {
      result = { ok: false, error: "Couldn't reach LEAF. Check your connection; LEAF will keep trying." };
    }
    this.running = false;

    if (result.ok) {
      this.failures = 0;
      // Only drop the key if no newer value arrived while this one was in flight.
      if (this.jobs.get(key) === send) {
        this.jobs.delete(key);
        this.order.shift();
      }
      this.emit();
      void this.pump();
      return;
    }
    if (result.final) {
      this.stopped = result.error;
      this.order = [];
      this.jobs.clear();
      this.emit();
      this.settle(false);
      return;
    }
    this.failures++;
    this.emit(result.error);
    const delay = Math.min(MAX_DELAY_MS, 1000 * 2 ** (this.failures - 1));
    this.timer = this.schedule(() => {
      this.timer = null;
      void this.pump();
    }, delay);
  }
}
