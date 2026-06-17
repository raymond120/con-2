import { log } from "../logger";

/**
 * Tiny in-process token bucket. Defends the UI against accidental tap
 * storms (e.g. user double-taps "Submit" while the network is slow).
 *
 * NOT a security control — the BE must rate-limit independently.
 */
export class RateLimiter {
  private tokens: number;
  private lastRefill: number;

  constructor(
    public readonly name: string,
    private readonly capacity: number,
    private readonly refillPerSec: number,
  ) {
    this.tokens = capacity;
    this.lastRefill = Date.now();
  }

  private refill() {
    const now = Date.now();
    const elapsedSec = (now - this.lastRefill) / 1000;
    const add = elapsedSec * this.refillPerSec;
    if (add > 0) {
      this.tokens = Math.min(this.capacity, this.tokens + add);
      this.lastRefill = now;
    }
  }

  tryTake(cost = 1): boolean {
    this.refill();
    if (this.tokens >= cost) {
      this.tokens -= cost;
      return true;
    }
    log.warn("api", "client rate-limit hit", {
      data: { bucket: this.name, cost, tokens: this.tokens },
    });
    return false;
  }
}

export const buckets = {
  submitRequest: new RateLimiter("submitRequest", 3, 0.5),
  payments: new RateLimiter("payments", 2, 0.3),
  otp: new RateLimiter("otp", 3, 0.1),
};
