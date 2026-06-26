import * as THREE from 'three';
import { Bubble, createBubbleMaterial, SHAPE_ID } from './bubble.js';

// Spawns, pools, and updates bubbles. While the user is blowing and a frame is
// active, bubbles are emitted from the frame in a rate-limited stream.

const MAX_BUBBLES = 60;
const EMIT_INTERVAL = 0.14; // seconds between bubbles in a stream

export class BubbleManager {
  constructor(scene, screenToWorld) {
    this.scene = scene;
    this.screenToWorld = screenToWorld;
    this.template = createBubbleMaterial();
    this.pool = [];
    this._emitTimer = 0;
    this._tmp = new THREE.Vector3();
    this._tmp2 = new THREE.Vector3();
  }

  get count() {
    return this.pool.reduce((n, b) => n + (b.alive ? 1 : 0), 0);
  }

  _acquire() {
    for (const b of this.pool) if (!b.alive) return b;
    if (this.pool.length < MAX_BUBBLES) {
      const b = new Bubble(this.template);
      this.scene.add(b.mesh);
      this.pool.push(b);
      return b;
    }
    return null; // at capacity
  }

  /** Emit bubbles from the frame while blowing. Call every frame. */
  emit(frame, blowing, dt) {
    if (!frame?.active || !blowing) {
      this._emitTimer = EMIT_INTERVAL; // primed to fire immediately on next blow
      return;
    }
    this._emitTimer += dt;
    if (this._emitTimer < EMIT_INTERVAL) return;
    this._emitTimer = 0;
    this._spawnFromFrame(frame);
  }

  _spawnFromFrame(frame) {
    const b = this._acquire();
    if (!b) return;

    const pos = this.screenToWorld(frame.center.x, frame.center.y, 0, this._tmp).clone();

    // Frame radius is normalized; turn it into a world-space bubble size.
    const size = THREE.MathUtils.clamp(frame.radius * 2.6, 0.14, 0.7);

    // Fly toward the viewer (+z) with a little spread and upward bias.
    const velocity = new THREE.Vector3(
      (Math.random() - 0.5) * 0.6,
      0.3 + Math.random() * 0.3,
      1.6 + Math.random() * 0.9
    );

    b.spawn({
      position: pos,
      shapeId: SHAPE_ID[frame.shape] ?? 0,
      size,
      velocity,
      life: 5 + Math.random() * 2,
    });
  }

  // Pop bubbles an OPEN hand touches, judged in screen space so it matches what
  // the user sees. Pinching hands are making bubbles, so they don't pop.
  popWithHands(handLandmarks, hands, camera) {
    if (!handLandmarks?.length) return;
    const TIPS = [4, 8, 12, 16, 20, 9]; // fingertips + palm
    const pts = [];
    for (let h = 0; h < handLandmarks.length; h++) {
      if (hands[h]?.pinching) continue;
      const lm = handLandmarks[h];
      for (const i of TIPS)
        pts.push(this.screenToWorld(lm[i].x, lm[i].y, 0, new THREE.Vector3()).project(camera));
    }
    if (!pts.length) return;

    for (const b of this.pool) {
      if (!b.alive || b.state !== 'rise' || b.age < 0.25) continue;
      const c = this._tmp.copy(b.mesh.position).project(camera);
      const edge = this._tmp2.copy(b.mesh.position);
      edge.x += b.mesh.scale.x;
      edge.project(camera);
      const rNdc = Math.hypot(edge.x - c.x, edge.y - c.y) * 1.25;
      for (const p of pts) {
        if (Math.hypot(p.x - c.x, p.y - c.y) < rNdc) { b.pop(); break; }
      }
    }
  }

  update(dt) {
    for (const b of this.pool) b.update(dt);
  }
}
