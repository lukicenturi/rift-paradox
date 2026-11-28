/**
 * The air machine in 2614 is a job for two people. Sand jams its rotor, and the motor trips the breaker at once.
 * Bella holds the rotor free with a bar, and somebody must close the breaker (next to the machine) at that moment. The bar needs both her hands.
 *   t: seconds in Bella's cycle (work, then "ready", then "NOW!" and a short window).
 *   open: the window is open (the breaker works now).
 *   kick: the breaker was pulled too early; the handle snaps back (read and cleared by the animator).
 */
export const recyclerCall = { t: 0, open: false, kick: 0 };

export const CALL_READY = 7;
export const CALL_NOW = 8.6;
export const CALL_END = 13.2;

export function resetRecyclerCall(start = 0): void {
  recyclerCall.t = start;
  recyclerCall.open = false;
  recyclerCall.kick = 0;
}
