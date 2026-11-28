/**
 * A filter for mouse movement under pointer lock. Chrome and Edge on Windows sometimes report one event with a
 * huge movement (hundreds of pixels) in the middle of normal movement, and the view jumps. The filter drops an
 * event that is far bigger than the recent movement, and the first event after the lock (it often jumps too).
 */
export class MouseFilter {
  /** The recent size of one movement (pixels), smoothed. */
  private avg = 0;
  private skipNext = true;

  /** Call when the pointer lock starts. */
  reset(): void {
    this.avg = 0;
    this.skipNext = true;
  }

  /** True when the movement is real; false for a spike to ignore. */
  accept(dx: number, dy: number): boolean {
    if (this.skipNext) {
      this.skipNext = false;
      return false;
    }
    const size = Math.hypot(dx, dy);
    // A spike: big in itself, and much bigger than the recent movement. A fast real flick grows over a few events.
    if (size > 120 && size > 6 * Math.max(this.avg, 8)) return false;
    this.avg = this.avg * 0.7 + size * 0.3;
    return true;
  }
}

/** Keyboard and mouse input. Systems read the state and the "pressed this frame" keys. */
export class Input {
  private readonly filter = new MouseFilter();
  private down = new Set<string>();
  private pressed = new Set<string>();
  mouseDX = 0;
  mouseDY = 0;
  locked = false;
  onLockChange: (locked: boolean) => void = () => {};

  constructor(private readonly element: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      if (!this.filter.accept(e.movementX, e.movementY)) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.element;
      if (this.locked) this.filter.reset();
      this.onLockChange(this.locked);
    });
  }

  /**
   * Lock the pointer. Ask for raw movement first ("unadjustedMovement": no Windows mouse acceleration, and
   * fewer jumps). Browsers without it refuse; then lock in the normal way.
   */
  lock(): void {
    const el = this.element as HTMLElement & { requestPointerLock(o?: { unadjustedMovement?: boolean }): Promise<void> | void };
    try {
      const req = el.requestPointerLock({ unadjustedMovement: true }) as unknown;
      // A refusal (no raw movement on this system): lock in the normal way. Older browsers return nothing and lock normally.
      if (req instanceof Promise) req.catch(() => this.lockPlain());
    } catch {
      this.lockPlain();
    }
  }

  private lockPlain(): void {
    const req = this.element.requestPointerLock() as unknown;
    if (req instanceof Promise) req.catch(() => {});
  }

  unlock(): void {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  isDown(code: string): boolean {
    return this.down.has(code);
  }

  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  /** Call at the end of each frame. */
  endFrame(): void {
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
  }
}
