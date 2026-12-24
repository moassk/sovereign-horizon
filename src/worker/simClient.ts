import type { CampaignMode, PlayerCommand, SerializedWorldState } from '../sim-core';
import type { SimSpeed, WorkerCommand, WorkerMessage } from './protocol';

export type WorkerListener = (msg: WorkerMessage) => void;

export class SimClient {
  private worker: Worker;
  private nextSaveReq = 1;
  private nextCommandId = 1;
  private pendingSaves = new Map<number, (save: SerializedWorldState) => void>();

  constructor(onMessage: WorkerListener) {
    this.worker = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (ev: MessageEvent<WorkerMessage>) => {
      const msg = ev.data;
      if (msg.type === 'SAVE_EXPORTED') {
        const resolver = this.pendingSaves.get(msg.requestId);
        if (resolver) {
          this.pendingSaves.delete(msg.requestId);
          resolver(msg.save);
        }
      }
      onMessage(msg);
    };
    this.worker.onerror = (ev) =>
      onMessage({ type: 'ERROR', message: ev.message || 'خطأ في خيط المحاكاة' });
  }

  private send(cmd: WorkerCommand): void {
    this.worker.postMessage(cmd);
  }

  init(seed: number, playerCountry?: number, campaignMode?: CampaignMode): void {
    this.send({ type: 'INIT', seed, playerCountry, campaignMode });
  }

  startCampaign(playerCountry: number, campaignMode?: CampaignMode, seed?: number): void {
    this.send({ type: 'START_CAMPAIGN', playerCountry, campaignMode, seed });
  }

  selectCountry(countryIndex: number | null): void {
    this.send({ type: 'SELECT_COUNTRY', countryIndex });
  }

  sendCommand(command: PlayerCommand): number {
    const id = this.nextCommandId++;
    this.send({ type: 'COMMAND', id, command });
    return id;
  }

  setSpeed(speed: SimSpeed, keepPaused?: boolean): void {
    this.send({ type: 'SET_SPEED', speed, keepPaused });
  }

  pause(): void {
    this.send({ type: 'PAUSE' });
  }

  resume(): void {
    this.send({ type: 'RESUME' });
  }

  acquirePauseLock(lockId: string): void {
    this.send({ type: 'ACQUIRE_PAUSE_LOCK', lockId });
  }

  releasePauseLock(lockId: string): void {
    this.send({ type: 'RELEASE_PAUSE_LOCK', lockId });
  }

  setAutoPause(enabled: boolean): void {
    this.send({ type: 'SET_AUTO_PAUSE', enabled });
  }

  stepDay(): void {
    this.send({ type: 'STEP_DAY' });
  }

  exportSave(): Promise<SerializedWorldState> {
    return new Promise((resolve) => {
      const requestId = this.nextSaveReq++;
      this.pendingSaves.set(requestId, resolve);
      this.send({ type: 'EXPORT_SAVE', requestId });
    });
  }

  loadSave(save: SerializedWorldState): void {
    this.send({ type: 'LOAD_SAVE', save });
  }

  dispose(): void {
    this.pendingSaves.clear();
    this.worker.terminate();
  }
}
