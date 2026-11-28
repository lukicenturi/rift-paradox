/**
 * The generator procedure in 2614. The coupler only turns while the generator is stopped,
 * and the generator powers the Seam shield. So:
 *   1. switch the shield to its backup cells (control room): a countdown starts;
 *   2. stop the generator (generator room);
 *   3. turn the coupler;
 *   4. start the generator again, before the backup cells are empty.
 * If the cells run out while the generator is stopped, the emergency system restarts it the old way.
 * This is a short, live state (it is not saved): a reload or a time jump puts it back to normal.
 */
export type GenPhase = 'running' | 'backup' | 'stopped' | 'recharging';

export const BACKUP_SECONDS = 60;
export const RECHARGE_SECONDS = 15;

export const genProc = {
  phase: 'running' as GenPhase,
  /** Seconds left on the backup cells (phases 'backup' and 'stopped'). */
  backupLeft: 0,
  /** Seconds until the backup cells can be used again (phase 'recharging'). */
  rechargeLeft: 0,
  /** The coupler was turned while the generator was stopped (it takes effect when the generator starts). */
  couplerFlipped: false,
};

export function resetGenProc(): void {
  genProc.phase = 'running';
  genProc.backupLeft = 0;
  genProc.rechargeLeft = 0;
  genProc.couplerFlipped = false;
}

/** The coupler as you see it now: the saved fact, turned once more if it was turned during this stop. */
export function couplerUpright(generatorRepaired: boolean): boolean {
  return generatorRepaired !== genProc.couplerFlipped;
}
