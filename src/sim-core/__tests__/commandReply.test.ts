import { describe, expect, it } from 'vitest';
import { COMMAND_ERROR_AR } from '../../i18n/ar';
import { createWorld, enqueueCommand, flushCommands, type PlayerCommand, type WorldState } from '..';
import type { WorkerMessage } from '../../worker/protocol';

type CommandReply = Extract<WorkerMessage, { type: 'COMMAND_RESULT' }>;

function executeConfirmedCommand(
  world: WorldState | null,
  id: number,
  command: PlayerCommand,
): CommandReply {
  try {
    if (!world) {
      return { type: 'COMMAND_RESULT', id, ok: false, reason: 'cmd.error.noWorld' };
    }
    const c = command.country;
    if (!Number.isInteger(c) || c < 0 || c >= world.n) {
      return { type: 'COMMAND_RESULT', id, ok: false, reason: 'cmd.error.invalidCountry' };
    }
    if (command.type !== 'setPlayer' && world.player >= 0 && c !== world.player) {
      return { type: 'COMMAND_RESULT', id, ok: false, reason: 'cmd.error.wrongPlayer' };
    }
    const prevErr = world.lastCommandError;
    enqueueCommand(world, command);
    flushCommands(world);
    const nextErr = world.lastCommandError;
    const rejected =
      nextErr !== null &&
      nextErr.countryIndex === c &&
      (!prevErr ||
        prevErr.code !== nextErr.code ||
        prevErr.day !== nextErr.day ||
        prevErr.messageAr !== nextErr.messageAr);
    if (rejected) {
      return { type: 'COMMAND_RESULT', id, ok: false, reason: 'cmd.error.commandRejected' };
    }
    return { type: 'COMMAND_RESULT', id, ok: true };
  } catch {
    return { type: 'COMMAND_RESULT', id, ok: false, reason: 'cmd.error.executionFailed' };
  }
}

describe('P1.12a worker-confirmed command reply contract', () => {
  it('returns { id, ok: true } for a valid player command', () => {
    const w = createWorld(20000101);
    const reply = executeConfirmedCommand(w, 42, {
      type: 'enableFreeplay',
      country: w.player,
    });
    expect(reply).toEqual({ type: 'COMMAND_RESULT', id: 42, ok: true });
    expect(w.freeplayMode).toBe(true);
  });

  it('returns { id, ok: false, reason } with an Arabic i18n key when rejected', () => {
    const w = createWorld(20000101);

    const noWorld = executeConfirmedCommand(null, 1, { type: 'enableFreeplay', country: 0 });
    expect(noWorld).toEqual({ type: 'COMMAND_RESULT', id: 1, ok: false, reason: 'cmd.error.noWorld' });
    if (!noWorld.ok) expect(COMMAND_ERROR_AR[noWorld.reason]).toBeTruthy();

    const badCountry = executeConfirmedCommand(w, 2, { type: 'enableFreeplay', country: -1 });
    expect(badCountry).toEqual({ type: 'COMMAND_RESULT', id: 2, ok: false, reason: 'cmd.error.invalidCountry' });
    if (!badCountry.ok) expect(COMMAND_ERROR_AR[badCountry.reason]).toBeTruthy();

    const otherCountry = (w.player + 1) % w.n;
    const wrongPlayer = executeConfirmedCommand(w, 3, { type: 'enableFreeplay', country: otherCountry });
    expect(wrongPlayer).toEqual({ type: 'COMMAND_RESULT', id: 3, ok: false, reason: 'cmd.error.wrongPlayer' });
    if (!wrongPlayer.ok) expect(COMMAND_ERROR_AR[wrongPlayer.reason]).toBeTruthy();
  });

  it('maps every documented command error key to non-empty Arabic copy', () => {
    const keys = [
      'cmd.error.noWorld',
      'cmd.error.invalidCountry',
      'cmd.error.wrongPlayer',
      'cmd.error.commandRejected',
      'cmd.error.executionFailed',
    ];
    for (const k of keys) {
      expect(typeof COMMAND_ERROR_AR[k]).toBe('string');
      expect(COMMAND_ERROR_AR[k].length).toBeGreaterThan(0);
    }
  });
});
