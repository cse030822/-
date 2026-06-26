import * as THREE from 'three';

// Builds the Three.js stage: renderer, perspective camera, lights, the mirrored
// webcam background plane, and a screen->world helper that maps MediaPipe's
// normalized coordinates onto the z=0 interaction plane.

const CAM_Z = 6; // camera distance; interaction happens around z = 0
const FOV = 50;
const BG_Z = -12; // webcam background sits behind the play space

export function createScene(canvas, video) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    premultipliedAlpha: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x05060a, 1);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.set(0, 0, CAM_Z);
  camera.lookAt(0, 0, 0);

  // Lights (the bubble shader is mostly self-lit, but the frame preview and any
  // standard materials want some).
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 0.8);
  key.position.set(2, 3, 4);
  scene.add(key);

  // Mirrored webcam background.
  const videoTex = new THREE.VideoTexture(video);
  videoTex.colorSpace = THREE.SRGBColorSpace;
  const bgMat = new THREE.MeshBasicMaterial({
    map: videoTex,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
  const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), bgMat);
  bgMesh.scale.x = -1; // horizontal mirror -> looks like a mirror
  bgMesh.position.z = BG_Z;
  bgMesh.renderOrder = -1;
  scene.add(bgMesh);

  // Visible world half-extents at a given z (for both bg sizing and mapping).
  function halfExtentsAt(z) {
    const dist = CAM_Z - z;
    const halfH = Math.tan(THREE.MathUtils.degToRad(FOV) / 2) * dist;
    const halfW = halfH * camera.aspect;
    return { halfW, halfH };
  }

  /**
   * Map normalized MediaPipe coords (x,y in 0..1, origin top-left of the *video*)
   * to a world position on the z=depth plane, applying the same mirror as the bg.
   */
  function screenToWorld(nx, ny, depth = 0, target = new THREE.Vector3()) {
    const { halfW, halfH } = halfExtentsAt(depth);
    const x = (0.5 - nx) * 2 * halfW; // mirror: hand on user's right -> screen right
    const y = (0.5 - ny) * 2 * halfH; // video y is top-down; world y is up
    return target.set(x, y, depth);
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);

    // Cover-fit the webcam plane to the viewport at its depth.
    const { halfW, halfH } = halfExtentsAt(BG_Z);
    const viewW = halfW * 2;
    const viewH = halfH * 2;
    const vidAspect =
      video.videoWidth && video.videoHeight
        ? video.videoWidth / video.videoHeight
        : 16 / 9;
    let pw = viewW;
    let ph = viewW / vidAspect;
    if (ph < viewH) {
      ph = viewH;
      pw = viewH * vidAspect;
    }
    bgMesh.scale.set(-pw, ph, 1);
  }

  resize();
  window.addEventListener('resize', resize);

  return { renderer, scene, camera, screenToWorld, halfExtentsAt, resize };
}
