import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { WorkerCommand, WorkerMessage } from '../protocol';

/** The real worker with a stand-in for its global scope and a clock the test moves by hand. */
describe('E13 — the worker during a developer time jump', () => {
  const inbox: WorkerMessage[] = [];
  const scope: { postMessage: (m: WorkerMessage) => void; onmessage?: (ev: { data: WorkerCommand }) => void } = {
    postMessage: (m) => inbox.push(m),
  };
  const send = (data: WorkerCommand) => scope.onmessage!({ data });
  const last = <T extends WorkerMessage['type']>(type: T) =>
    inbox.filter((m): m is Extract<WorkerMessage, { type: T }> => m.type === type).at(-1);

  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    vi.stubGlobal('self', scope);
    await import('../sim.worker');
  });
  afterAll(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('answers between slices, reports progress, cancels, and sends a new picture for a scenario', () => {
    send({ type: 'INIT', seed: 7, playerCountry: 0 });
    const player = last('SNAPSHOT')!.snapshot.player;
    send({ type: 'COMMAND', id: 1, command: { type: 'devAdvance', country: player, days: 5 } });
    expect(last('COMMAND_RESULT')).toMatchObject({ id: 1, ok: false });
    send({ type: 'COMMAND', id: 2, command: { type: 'setDevMode', country: player, on: true } });
    send({ type: 'COMMAND', id: 3, command: { type: 'devAdvance', country: player, days: 4000 } });
    expect(last('COMMAND_RESULT')).toMatchObject({ id: 3, ok: true });

    vi.advanceTimersByTime(40 * 12);
    const during = last('DELTA')!.delta.playerDetail!.dev!.job!;
    expect(during.running).toBe(true);
    send({ type: 'COMMAND', id: 4, command: { type: 'devCancel', country: player } });
    expect(last('COMMAND_RESULT')).toMatchObject({ id: 4, ok: true });
    const stopped = last('DELTA')!.delta;
    expect(stopped.playerDetail!.dev!.job!.running).toBe(false);
    expect(stopped.day).toBeGreaterThan(0);
    vi.advanceTimersByTime(400);
    expect(last('DELTA')!.delta.day).toBe(stopped.day);

    send({ type: 'COMMAND', id: 5, command: { type: 'devLoadScenario', country: player, scenarioId: 'bankrupt' } });
    expect(last('COMMAND_RESULT')).toMatchObject({ id: 5, ok: true });
    const fresh = last('SNAPSHOT')!.snapshot;
    expect(fresh.ids?.[fresh.player] ?? fresh.player).not.toBe(player);
    vi.advanceTimersByTime(400);
    expect(last('DELTA')!.delta.playerDetail!.dev).toMatchObject({ scenario: null, used: true });
    expect(last('simError')).toBeUndefined();
  });
});
