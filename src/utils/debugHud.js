// Tiny on-screen debug readout, toggled with the H key. Essential for tuning the
// pinch + blow thresholds since the webcam interaction can't be unit-tested.

export class DebugHud {
  constructor(el) {
    this.el = el;
    this.visible = false;
    this._frames = 0;
    this._fps = 0;
    this._acc = 0;
    window.addEventListener('keydown', (e) => {
      if (e.key === 'h' || e.key === 'H') this.toggle();
    });
  }

  toggle() {
    this.visible = !this.visible;
    this.el.classList.toggle('visible', this.visible);
  }

  tick(dt) {
    this._frames++;
    this._acc += dt;
    if (this._acc >= 0.5) {
      this._fps = Math.round(this._frames / this._acc);
      this._frames = 0;
      this._acc = 0;
    }
  }

  render({ hands, frame, blowScore, blowing, bubbles }) {
    if (!this.visible) return;
    const handLines = hands
      .map((h, i) => `  hand${i}: ${h.pinching ? `pinch ${h.count} → ${h.shape}` : 'open'}`)
      .join('\n');
    this.el.textContent = [
      `fps      : ${this._fps}`,
      `hands    : ${hands.length}`,
      handLines || '  (none)',
      `frame    : ${frame?.active ? `${frame.shape} (${frame.twoHanded ? '2-hand' : '1-hand'})` : '—'}`,
      `blowScore: ${blowScore.toFixed(2)} ${blowing ? '🌬️ BLOW' : ''}`,
      `bubbles  : ${bubbles}`,
    ].join('\n');
  }
}
