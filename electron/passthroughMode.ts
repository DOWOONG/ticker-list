import { screen, type BrowserWindow, type Point, type Rectangle } from 'electron';

const HOLD_MS = 3000;
const POLL_MS = 100;

export class PassthroughController {
  private timer: ReturnType<typeof setInterval> | null = null;
  private hoverStart: number | null = null;
  private passthroughActive = false;
  private alwaysPassthrough = false;

  constructor(private readonly getWindow: () => BrowserWindow | null) {}

  setAlwaysPassthrough(enabled: boolean): void {
    this.alwaysPassthrough = enabled;
    if (enabled) {
      this.hoverStart = null;
      this.sendHoldProgress(0);
      this.setPassthrough(true);
      return;
    }
    this.forceDisable();
  }

  isAlwaysPassthrough(): boolean {
    return this.alwaysPassthrough;
  }

  start(): void {
    this.stop();
    this.timer = setInterval(() => this.tick(), POLL_MS);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.forceDisable();
    this.alwaysPassthrough = false;
  }

  forceDisable(): void {
    if (this.alwaysPassthrough) return;
    this.hoverStart = null;
    this.sendHoldProgress(0);
    this.setPassthrough(false);
  }

  toggleAlwaysPassthrough(): boolean {
    this.setAlwaysPassthrough(!this.alwaysPassthrough);
    return this.alwaysPassthrough;
  }

  private tick(): void {
    if (this.alwaysPassthrough) return;

    const win = this.getWindow();
    if (!win || win.isDestroyed()) return;

    const cursor = screen.getCursorScreenPoint();
    const bounds = win.getBounds();
    const over = this.isOverTicker(cursor, bounds);

    if (!over) {
      this.hoverStart = null;
      this.sendHoldProgress(0);
      if (this.passthroughActive) {
        this.setPassthrough(false);
      }
      return;
    }

    if (this.passthroughActive) return;

    if (this.hoverStart === null) {
      this.hoverStart = Date.now();
    }

    const elapsed = Date.now() - this.hoverStart;
    const progress = Math.min(100, Math.round((elapsed / HOLD_MS) * 100));
    this.sendHoldProgress(progress);

    if (elapsed >= HOLD_MS) {
      this.setPassthrough(true);
      this.sendHoldProgress(100);
    }
  }

  private setPassthrough(active: boolean): void {
    const win = this.getWindow();
    if (!win || win.isDestroyed() || this.passthroughActive === active) return;

    this.passthroughActive = active;
    win.setIgnoreMouseEvents(active, { forward: true });
    win.webContents.send('ticker:passthrough', active);

    if (!active) {
      this.hoverStart = null;
      this.sendHoldProgress(0);
    }
  }

  private sendHoldProgress(progress: number): void {
    const win = this.getWindow();
    if (!win || win.isDestroyed() || this.passthroughActive) return;
    win.webContents.send('ticker:hold-progress', progress);
  }

  private isOverTicker(cursor: Point, bounds: Rectangle): boolean {
    return (
      cursor.x >= bounds.x &&
      cursor.x < bounds.x + bounds.width &&
      cursor.y >= bounds.y &&
      cursor.y < bounds.y + bounds.height
    );
  }
}
