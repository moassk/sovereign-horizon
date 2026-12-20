/**
 * 100% Offline Procedural Web Audio Synthesizer for War Room UI SFX.
 * Zero external audio files, zero network requests, safe no-op in non-browser/muted environments.
 */

export type SfxKind = 'click' | 'confirm' | 'alert' | 'war' | 'victory';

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

export function playUiSfx(kind: SfxKind, enabled: boolean, volumePct: number): void {
  if (!enabled || volumePct <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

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
