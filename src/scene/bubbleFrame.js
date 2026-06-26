import * as THREE from 'three';

// The glowing wand outline shown while the user pinches, before they blow. Its
// shape mirrors the current finger-count selection and it tracks the hands.

function ringPoints(shape) {
  const pts = [];
  if (shape === 'circle') {
    const n = 48;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
    }
  } else if (shape === 'triangle' || shape === 'square') {
    const n = shape === 'triangle' ? 3 : 4;
    const off = Math.PI / 2; // point upward
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
    }
  } else if (shape === 'star') {
    const spikes = 5;
    const off = Math.PI / 2;
    for (let i = 0; i < spikes * 2; i++) {
      const a = off + (i / (spikes * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? 1 : 0.45;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
    }
  }
  return pts;
}

export class BubbleFrame {
  constructor(scene, screenToWorld) {
    this.screenToWorld = screenToWorld;
    this.group = new THREE.Group();
    this.loops = {};
    this._tmp = new THREE.Vector3();

    for (const shape of ['circle', 'triangle', 'square', 'star']) {
      const geo = new THREE.BufferGeometry().setFromPoints(ringPoints(shape));
      const mat = new THREE.LineBasicMaterial({
        color: 0x9fe8ff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const loop = new THREE.LineLoop(geo, mat);
      loop.visible = false;
      this.loops[shape] = loop;
      this.group.add(loop);
    }
    scene.add(this.group);
  }

  update(frame, time) {
    const visibleShape = frame?.active ? frame.shape : null;
    for (const [shape, loop] of Object.entries(this.loops)) {
      loop.visible = shape === visibleShape;
    }
    if (!visibleShape) return;

    const loop = this.loops[visibleShape];
    this.screenToWorld(frame.center.x, frame.center.y, 0, this._tmp);
    loop.position.copy(this._tmp);
    const size = THREE.MathUtils.clamp(frame.radius * 5.0, 0.28, 1.8);
    loop.scale.setScalar(size);
    loop.rotation.z = visibleShape === 'circle' ? 0 : frame.angle;

    // Iridescent shimmer + a gentle breathing pulse.
    loop.material.color.setHSL((time * 0.15) % 1, 0.8, 0.7);
    loop.material.opacity = 0.7 + 0.25 * Math.sin(time * 4);
  }
}
