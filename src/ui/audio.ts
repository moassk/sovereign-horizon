/**
 * 100% Offline Procedural Web Audio Synthesizer for War Room UI SFX.
 * `alert` is the news sound.
 * Zero external audio files, zero network requests, safe no-op in non-browser/muted environments.
 */

export type SfxKind = 'click' | 'confirm' | 'alert' | 'war' | 'battle' | 'victory';

interface ToneStep {
  freq: number;
  endFreq?: number;
  duration: number;
  delay: number;
  type: OscillatorType;
  gain: number;
}

const PATTERNS: Record<SfxKind, ToneStep[]> = {
  click: [{ freq: 520, endFreq: 340, duration: 0.04, delay: 0, type: 'triangle', gain: 0.16 }],
  confirm: [
    { freq: 440, duration: 0.06, delay: 0, type: 'sine', gain: 0.18 },
    { freq: 660, duration: 0.09, delay: 0.055, type: 'sine', gain: 0.2 },
  ],
  alert: [
    { freq: 392, duration: 0.08, delay: 0, type: 'triangle', gain: 0.22 },
    { freq: 523.25, duration: 0.08, delay: 0.09, type: 'triangle', gain: 0.22 },
    { freq: 392, duration: 0.11, delay: 0.18, type: 'triangle', gain: 0.18 },
  ],
  war: [
    { freq: 130, endFreq: 92, duration: 0.18, delay: 0, type: 'sawtooth', gain: 0.2 },
    { freq: 98, endFreq: 74, duration: 0.24, delay: 0.14, type: 'triangle', gain: 0.24 },
  ],
  battle: [
    { freq: 180, endFreq: 60, duration: 0.09, delay: 0, type: 'square', gain: 0.16 },
    { freq: 150, endFreq: 50, duration: 0.12, delay: 0.11, type: 'square', gain: 0.14 },
  ],
  victory: [
    { freq: 523.25, duration: 0.11, delay: 0, type: 'triangle', gain: 0.2 },
    { freq: 659.25, duration: 0.11, delay: 0.1, type: 'triangle', gain: 0.2 },
    { freq: 783.99, duration: 0.18, delay: 0.2, type: 'sine', gain: 0.24 },
  ],
};

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/** Two callers asking for the same sound at once should be heard once. */
const REPEAT_GAP_SEC = 0.12;
const lastPlayed: Partial<Record<SfxKind, number>> = {};

export function playUiSfx(kind: SfxKind, enabled: boolean, volumePct: number): void {
  if (!enabled || volumePct <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const last = lastPlayed[kind];
  if (last !== undefined && ctx.currentTime >= last && ctx.currentTime - last < REPEAT_GAP_SEC) return;
  lastPlayed[kind] = ctx.currentTime;

  const master = Math.max(0, Math.min(1, volumePct / 100));
  const now = ctx.currentTime;
  const steps = PATTERNS[kind];

  for (const step of steps) {
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    osc.type = step.type;
    osc.frequency.setValueAtTime(step.freq, now + step.delay);
    if (step.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, step.endFreq),
        now + step.delay + step.duration,
      );
    }

    const peak = Math.max(0.0001, step.gain * master);
    gainNode.gain.setValueAtTime(0.0001, now + step.delay);
    gainNode.gain.linearRampToValueAtTime(peak, now + step.delay + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + step.delay + step.duration);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    osc.start(now + step.delay);
    osc.stop(now + step.delay + step.duration + 0.02);
  }
}

export interface SfxWatchState {
  phase: string;
  day: number;
  seed: number;
  playerCountry: number;
  wars: ReadonlyArray<{ id: number }>;
  activeBattles: ReadonlyArray<{ id: number; attackerIndex: number; defenderIndex: number }>;
}

/**
 * Sounds for what just happened in the game: a new war anywhere, a new battle of the player's.
 * A new campaign or a loaded save jumps in time and stays silent.
 */
export function gameSfxFor(prev: SfxWatchState, next: SfxWatchState): SfxKind[] {
  const step = next.day - prev.day;
  const sameGame = prev.seed === next.seed && prev.playerCountry === next.playerCountry;
  if (prev.phase !== 'playing' || next.phase !== 'playing' || !sameGame || step < 0 || step > 40) return [];
  const out: SfxKind[] = [];
  const oldWars = new Set(prev.wars.map((w) => w.id));
  if (next.wars.some((w) => !oldWars.has(w.id))) out.push('war');
  const oldBattles = new Set(prev.activeBattles.map((b) => b.id));
  const mine = (b: { attackerIndex: number; defenderIndex: number }) =>
    b.attackerIndex === next.playerCountry || b.defenderIndex === next.playerCountry;
  if (next.activeBattles.some((b) => !oldBattles.has(b.id) && mine(b))) out.push('battle');
  return out;
}

// Browser only: click and battle/war sounds hook themselves up, so no screen has to call them.
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  // Loaded late because the store imports this file.
  void import('./store').then(({ useSimStore }) => {
    const play = (kind: SfxKind) => {
      const { sfxEnabled, sfxVolume } = useSimStore.getState();
      playUiSfx(kind, sfxEnabled, sfxVolume);
    };
    const onClick = (event: MouseEvent) => {
      if ((event.target as Element | null)?.closest?.('button:not(:disabled), [role="button"]')) play('click');
    };
    document.addEventListener('click', onClick, true);
    const unsubscribe = useSimStore.subscribe((next, prev) => {
      for (const kind of gameSfxFor(prev, next)) play(kind);
    });
    import.meta.hot?.dispose(() => {
      document.removeEventListener('click', onClick, true);
      unsubscribe();
    });
  });
}
