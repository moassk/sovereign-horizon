import { afterEach, describe, expect, it, vi } from 'vitest';
import { gameSfxFor, playUiSfx, type SfxWatchState } from '../audio';

const base: SfxWatchState = { phase: 'playing', day: 100, seed: 1, playerCountry: 0, wars: [], activeBattles: [] };
const battle = (id: number, attackerIndex: number) => ({ id, attackerIndex, defenderIndex: 5 });

afterEach(() => vi.unstubAllGlobals());

describe('game sounds', () => {
  it('announces a new war and the player’s new battle only', () => {
    expect(gameSfxFor(base, { ...base, day: 101, wars: [{ id: 1 }] })).toEqual(['war']);
    expect(gameSfxFor(base, { ...base, activeBattles: [battle(1, 0)] })).toEqual(['battle']);
    expect(gameSfxFor(base, { ...base, activeBattles: [battle(2, 9)] })).toEqual([]);
  });

  it('stays silent when a save or a new campaign jumps in time', () => {
    expect(gameSfxFor(base, { ...base, day: 900, wars: [{ id: 1 }] })).toEqual([]);
    expect(gameSfxFor(base, { ...base, seed: 2, wars: [{ id: 1 }] })).toEqual([]);
  });

  it('scales with the volume setting and is silent when muted', () => {
    const peaks: number[] = [];
    const node = () => ({ connect: () => {} });
    class FakeContext {
      state = 'running';
      currentTime = 0;
      destination = {};
      createOscillator = () => ({
        ...node(),
        type: '',
        frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
        start: () => {},
        stop: () => {},
      });
      createGain = () => ({
        ...node(),
        gain: {
          setValueAtTime: () => {},
          linearRampToValueAtTime: (v: number) => peaks.push(v),
          exponentialRampToValueAtTime: () => {},
        },
      });
    }
    vi.stubGlobal('window', { AudioContext: FakeContext });
    playUiSfx('click', false, 100);
    playUiSfx('click', true, 0);
    expect(peaks).toHaveLength(0);
    playUiSfx('click', true, 100);
    playUiSfx('confirm', true, 50);
    expect(peaks[0]).toBeCloseTo(0.16, 5);
    expect(peaks[1]).toBeCloseTo(0.09, 5);
  });
});
