// Interprets raw MediaPipe landmarks/blendshapes into the high-level gameplay
// state: per-hand pinch + finger count, the combined two-hand "bubble frame",
// and the blow signal. All positions stay in normalized video space (0..1);
// mirroring to world space happens later in sceneSetup.screenToWorld().

// Landmark indices (MediaPipe Hands).
const WRIST = 0;
const THUMB_TIP = 4;
const MIDDLE_MCP = 9;
const FINGER_TIPS = [8, 12, 16, 20]; // index, middle, ring, pinky

// Finger-count (incl. thumb) -> shape name.
const SHAPE_BY_COUNT = { 2: 'circle', 3: 'triangle', 4: 'square', 5: 'star' };

const dist2d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class Gestures {
  constructor() {
    // Blow signal smoothing + hysteresis state.
    this.blowScore = 0;
    this.blowing = false;
    // Per-hand shape stabilizers keyed by hand slot (0/1).
    this._shapeHold = [
      { count: 0, candidate: 0, frames: 0 },
      { count: 0, candidate: 0, frames: 0 },
    ];
  }

  /**
   * @param {Array} handLandmarks  array of 21-point hand landmark arrays
   * @param {Map<string,number>} blendshapes  face blendshape scores
   * @returns {{hands:Array, frame:Object|null, blowScore:number, blowing:boolean}}
   */
  update(handLandmarks, blendshapes) {
    const hands = handLandmarks.map((lm, i) => this._analyzeHand(lm, i));
    const pinching = hands.filter((h) => h.pinching);

    let frame = null;
    if (pinching.length >= 2) {
      // Two-handed: a single frame spanning the two pinch points.
      const [a, b] = pinching;
      const center = { x: (a.point.x + b.point.x) / 2, y: (a.point.y + b.point.y) / 2 };
      const span = dist2d(a.point, b.point);
      frame = {
        active: true,
        twoHanded: true,
        // Larger finger count wins; ties keep the first hand's shape.
        shape: a.count >= b.count ? a.shape : b.shape,
        count: Math.max(a.count, b.count),
        center,
        radius: Math.max(0.06, span * 0.5),
        angle: Math.atan2(b.point.y - a.point.y, b.point.x - a.point.x),
      };
    } else if (pinching.length === 1) {
      // One-handed fallback: a smaller frame around the single pinch.
      const h = pinching[0];
      frame = {
        active: true,
        twoHanded: false,
        shape: h.shape,
        count: h.count,
        center: { ...h.point },
        radius: Math.max(0.05, h.size * 1.1),
        angle: 0,
      };
    }

    this._updateBlow(blendshapes);

    return { hands, frame, blowScore: this.blowScore, blowing: this.blowing };
  }

  _analyzeHand(lm, slot) {
    const thumb = lm[THUMB_TIP];
    // Hand scale = wrist -> middle-finger MCP, used to normalize distances so
    // the pinch threshold is invariant to how close the hand is to the camera.
    const scale = Math.max(1e-4, dist2d(lm[WRIST], lm[MIDDLE_MCP]));

    const gathered = [];
    for (const tipIdx of FINGER_TIPS) {
      const tip = lm[tipIdx];
      if (dist2d(thumb, tip) / scale < 0.55) gathered.push(tip);
    }

    // Count includes the thumb. A pinch needs at least thumb + 1 finger.
    const rawCount = gathered.length >= 1 ? gathered.length + 1 : 0;
    const count = this._stabilizeCount(slot, rawCount);
    const pinching = count >= 2;

    // Pinch point = centroid of thumb + all gathered fingertips.
    let point = { x: thumb.x, y: thumb.y };
    if (gathered.length) {
      let sx = thumb.x, sy = thumb.y;
      for (const g of gathered) { sx += g.x; sy += g.y; }
      const n = gathered.length + 1;
      point = { x: sx / n, y: sy / n };
    }

    return {
      pinching,
      count,
      shape: SHAPE_BY_COUNT[count] ?? null,
      point,
      size: scale, // normalized hand size, handy for the one-hand frame
    };
  }

  // Require a finger-count to persist a few frames before committing, so the
  // chosen shape doesn't flicker between e.g. triangle/square mid-pinch.
  _stabilizeCount(slot, raw) {
    const s = this._shapeHold[slot];
    if (raw === s.candidate) {
      s.frames++;
    } else {
      s.candidate = raw;
      s.frames = 1;
    }
    if (s.frames >= 3) s.count = s.candidate;
    return s.count;
  }

  _updateBlow(blendshapes) {
    const pucker = blendshapes.get('mouthPucker') ?? 0;
    const funnel = blendshapes.get('mouthFunnel') ?? 0;
    const target = pucker + funnel; // ~0..2, "후" mouth pushes this high
    // Exponential smoothing to ride out per-frame jitter.
    this.blowScore += (target - this.blowScore) * 0.4;

    // Hysteresis: turn on harder than it turns off so a sustained blow holds.
    if (this.blowing) {
      if (this.blowScore < 0.32) this.blowing = false;
    } else {
      if (this.blowScore > 0.5) this.blowing = true;
    }
  }
}
