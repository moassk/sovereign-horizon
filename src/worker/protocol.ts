import type {
  CampaignMode,
  PlayerCommand,
  SerializedWorldState,
  WorldDelta,
  WorldSnapshot,
} from '../sim-core';

export type SimSpeed = 0 | 1 | 2 | 3 | 4 | 5;

export type WorkerCommand =
  | { type: 'INIT'; seed: number; playerCountry?: number; campaignMode?: CampaignMode }
  | { type: 'START_CAMPAIGN'; playerCountry: number; campaignMode?: CampaignMode; seed?: number }
  | { type: 'SELECT_COUNTRY'; countryIndex: number | null }
  | { type: 'COMMAND'; id: number; command: PlayerCommand }
  | { type: 'SET_SPEED'; speed: SimSpeed; keepPaused?: boolean }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'ACQUIRE_PAUSE_LOCK'; lockId: string }
  | { type: 'RELEASE_PAUSE_LOCK'; lockId: string }
  | { type: 'SET_AUTO_PAUSE'; enabled: boolean }
  | { type: 'STEP_DAY' }
  | { type: 'EXPORT_SAVE'; requestId: number }
  | { type: 'LOAD_SAVE'; save: SerializedWorldState };

export type WorkerMessage =
  | { type: 'SNAPSHOT'; snapshot: WorldSnapshot; paused: boolean; speed: SimSpeed; pauseLocked?: boolean }
  | { type: 'DELTA'; delta: WorldDelta }
  | { type: 'STATUS'; paused: boolean; speed: SimSpeed; pauseLocked?: boolean }
  | { type: 'SAVE_EXPORTED'; requestId: number; save: SerializedWorldState }
  | { type: 'COMMAND_RESULT'; id: number; ok: true }
  | { type: 'COMMAND_RESULT'; id: number; ok: false; reason: string }
  | { type: 'simError'; message: string; stack?: string }
  | { type: 'ERROR'; message: string };
