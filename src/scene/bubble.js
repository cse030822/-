import * as THREE from 'three';
import noiseGLSL from '../utils/noise.glsl?raw';
import vertSrc from '../shaders/bubble.vert?raw';
import fragSrc from '../shaders/bubble.frag?raw';

// Shape name -> shader id used by bubble.vert's shapeRadius().
export const SHAPE_ID = { circle: 0, triangle: 1, square: 2, star: 3 };

const SHARED_GEOMETRY = new THREE.IcosahedronGeometry(1, 4); // ~2562 verts

// Cute face drawn once, shared by every bubble as a billboarded sprite texture.
function makeFaceTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(255,140,175,0.5)'; // rosy cheeks
  g.beginPath(); g.arc(82, 150, 15, 0, 7); g.fill();
  g.beginPath(); g.arc(174, 150, 15, 0, 7); g.fill();
  const eye = (ex) => {                   // eyes with a shine dot
    g.fillStyle = '#23304a';
    g.beginPath(); g.ellipse(ex, 120, 14, 18, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath(); g.arc(ex - 5, 113, 5, 0, 7); g.fill();
  };
  eye(98); eye(158);
  g.fillStyle = 'rgba(70,90,120,0.7)';    // tiny nose
  g.beginPath(); g.arc(128, 142, 3.5, 0, 7); g.fill();
  g.strokeStyle = '#23304a'; g.lineWidth = 6; g.lineCap = 'round'; // happy smile
  g.beginPath(); g.arc(128, 150, 20, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const SHARED_FACE_TEX = makeFaceTexture();

// One template material; each bubble clones it so it can own its uniforms.
export function createBubbleMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: noiseGLSL + '\n' + vertSrc,
    fragmentShader: noiseGLSL + '\n' + fragSrc,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide, // see the back of the translucent film through the front
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uShapeId: { value: 0 },
      uNoiseAmp: { value: 0.1 },
      uNoiseFreq: { value: 1.1 },
      uSpawn: { value: 0 },
      uSeed: { value: 0 },
      uOpacity: { value: 1 },
      uFilmScale: { value: 5.5 },
      uLightDir: { value: new THREE.Vector3(0.4, 0.6, 1).normalize() },
    },
  });
}

export class Bubble {
  constructor(templateMaterial) {
    this.material = templateMaterial.clone();
    this.mesh = new THREE.Mesh(SHARED_GEOMETRY, this.material);
    this.mesh.visible = false;
    this.alive = false;
    this.velocity = new THREE.Vector3();
    this.age = 0;
    this.life = 0;
    this.state = 'idle'; // 'rise' | 'pop' | 'idle'
    this.baseScale = 1;
    this.swaySeed = 0;

    // Camera-facing face sprite parented at the bubble centre: always upright and
    // visible no matter how the bubble sways.
    this.faceMat = new THREE.SpriteMaterial({
      map: SHARED_FACE_TEX,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.face = new THREE.Sprite(this.faceMat);
    this.face.scale.setScalar(1.45);
    this.face.renderOrder = 10;
    this.mesh.add(this.face);
  }

  spawn({ position, shapeId, size, velocity, life = 6 }) {
    this.mesh.position.copy(position);
    this.baseScale = size;
    this.mesh.scale.setScalar(size * 0.2); // start small, surface-tension grows it
    this.velocity.copy(velocity);
    this.age = 0;
    this.life = life;
    this.alive = true;
    this.state = 'rise';
    this.swaySeed = Math.random() * 100;
    this.mesh.visible = true;

    const u = this.material.uniforms;
    u.uShapeId.value = shapeId;
    u.uSeed.value = Math.random() * 10;
    u.uSpawn.value = 1;
    u.uOpacity.value = 0;
    // Slight per-bubble variety in wobble (kept low so shapes stay crisp).
    u.uNoiseAmp.value = 0.08 + Math.random() * 0.05;
  }

  pop() {
    if (this.state === 'rise') {
      this.state = 'pop';
      this.age = 0;
    }
  }

  update(dt) {
    if (!this.alive) return false;
    const u = this.material.uniforms;
    this.age += dt;
    u.uTime.value += dt;
    u.uSpawn.value = Math.max(0, u.uSpawn.value - dt * 1.5); // jiggle settles

    if (this.state === 'rise') {
      // Buoyant drift + gentle air sway.
      const t = u.uTime.value;
      this.velocity.y += dt * 0.15; // buoyancy
      const swayX = Math.sin(t * 1.3 + this.swaySeed) * 0.25;
      const swayY = Math.cos(t * 0.9 + this.swaySeed) * 0.12;
      this.mesh.position.x += (this.velocity.x + swayX) * dt;
      this.mesh.position.y += (this.velocity.y + swayY) * dt;
      this.mesh.position.z += this.velocity.z * dt;
      // Gentle in-plane tilt sway only -> shape stays face-on and readable.
      this.mesh.rotation.z = Math.sin(t * 0.8 + this.swaySeed) * 0.16;

      // Pop in with a springy overshoot (easeOutBack), then a gentle jelly pulse.
      const g = Math.min(1, this.age / 0.45);
      const back = 1 + 2.70158 * Math.pow(g - 1, 3) + 1.70158 * Math.pow(g - 1, 2);
      const pulse = 1 + Math.sin(t * 3.0 + this.swaySeed) * 0.05;
      this.mesh.scale.setScalar(this.baseScale * back * pulse);
      u.uOpacity.value = Math.min(1, this.age / 0.4);

      // Pop when it floats past the camera or outlives its lifetime.
      if (this.mesh.position.z > 5.2 || this.age > this.life) this.pop();
    } else if (this.state === 'pop') {
      // Quick burst then vanish.
      const k = this.age / 0.25;
      this.mesh.scale.setScalar(this.baseScale * (1 + k * 0.7));
      u.uOpacity.value = Math.max(0, 1 - k);
      this.mesh.position.addScaledVector(this.velocity, dt);
      if (k >= 1) this._retire();
    }

    this.faceMat.opacity = u.uOpacity.value; // face fades in/out with the bubble
    return this.alive;
  }

  _retire() {
    this.alive = false;
    this.state = 'idle';
    this.mesh.visible = false;
  }
}
