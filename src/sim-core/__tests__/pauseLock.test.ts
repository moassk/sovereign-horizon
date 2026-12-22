import { describe, expect, it } from 'vitest';
import type { SimSpeed } from '../../worker/protocol';

/**
 * Mirrors the P1.5 worker pause-lock state machine to verify:
 * - new campaign starts paused
 * - acquiring a lock pauses and records previous speed
 * - two stacked news items resume only after BOTH close
 * - previous speed is restored when the last lock is released
 */
class PauseLockController {
  paused = true;
  speed: SimSpeed = 2;
  lastActiveSpeed: Exclude<SimSpeed, 0> = 2;
  private locks = new Set<string>();
  private resumeSpeed: SimSpeed | null = null;
  private resumePaused: boolean | null = null;

  get lockCount() {
    return this.locks.size;
  }

  startCampaign(): void {
    this.locks.clear();
    this.resumeSpeed = null;
    this.resumePaused = null;
    this.paused = true;
  }

  setSpeed(next: SimSpeed): void {
    this.speed = next;
    if (next === 0) {
      this.paused = true;
    } else {
      this.lastActiveSpeed = next;
      if (this.locks.size > 0) {
        this.resumeSpeed = next;
        this.resumePaused = false;
        this.paused = true;
      } else {
        this.paused = false;
      }
    }
  }

  acquire(id: string): void {
    if (this.locks.has(id)) return;
    if (this.locks.size === 0) {
      this.resumeSpeed = this.speed;
      this.resumePaused = this.paused;
    }
    this.locks.add(id);
    this.paused = true;
  }

  release(id: string): void {
    if (!this.locks.delete(id)) return;
    if (this.locks.size === 0) {
      if (this.resumeSpeed !== null && this.resumeSpeed !== 0) {
        this.speed = this.resumeSpeed;
        this.lastActiveSpeed = this.resumeSpeed;
      }
      if (this.resumePaused === false) {
        this.paused = false;
      }
      this.resumeSpeed = null;
      this.resumePaused = null;
    }
  }

  resume(): void {
    if (this.speed === 0) this.speed = this.lastActiveSpeed;
    if (this.locks.size > 0) {
      this.resumePaused = false;
      this.paused = true;
    } else {
      this.paused = false;
    }
  }
}

describe('P1.5 start paused + worker pause lock', () => {
  it('starts a new campaign paused', () => {
    const ctl = new PauseLockController();
    ctl.setSpeed(3);
    expect(ctl.paused).toBe(false);
    ctl.startCampaign();
    expect(ctl.paused).toBe(true);
    expect(ctl.lockCount).toBe(0);
  });

  it('pauses on news item and restores previous speed on close', () => {
    const ctl = new PauseLockController();
    ctl.startCampaign();
    ctl.setSpeed(4);
    expect(ctl.paused).toBe(false);
    expect(ctl.speed).toBe(4);

    ctl.acquire('news:1');
    expect(ctl.paused).toBe(true);

    ctl.release('news:1');
    expect(ctl.paused).toBe(false);
    expect(ctl.speed).toBe(4);
  });

  it('keeps simulation paused until both stacked news items close', () => {
    const ctl = new PauseLockController();
    ctl.startCampaign();
    ctl.setSpeed(3);

    ctl.acquire('news:1');
    ctl.acquire('news:2');
    expect(ctl.paused).toBe(true);
    expect(ctl.lockCount).toBe(2);

    // Even attempting resume while locked keeps it paused
    ctl.resume();
    expect(ctl.paused).toBe(true);

    ctl.release('news:1');
    expect(ctl.paused).toBe(true);
    expect(ctl.lockCount).toBe(1);

    ctl.release('news:2');
    expect(ctl.paused).toBe(false);
    expect(ctl.speed).toBe(3);
  });

  it('stays paused after closing a news item if player was already paused', () => {
    const ctl = new PauseLockController();
    ctl.startCampaign();
    expect(ctl.paused).toBe(true);

    ctl.acquire('peace:10');
    expect(ctl.paused).toBe(true);

    ctl.release('peace:10');
    expect(ctl.paused).toBe(true);
  });
});
