import { startWebcam } from './camera/webcam.js';
import { createHandTracker } from './tracking/handTracker.js';
import { createFaceTracker } from './tracking/faceTracker.js';
import { Gestures } from './tracking/gestures.js';
import { createScene } from './scene/sceneSetup.js';
import { BubbleFrame } from './scene/bubbleFrame.js';
import { BubbleManager } from './scene/bubbleManager.js';
import { DebugHud } from './utils/debugHud.js';

const video = document.getElementById('webcam');
const canvas = document.getElementById('scene');
const overlay = document.getElementById('overlay');
const statusEl = document.getElementById('status');
const startBtn = document.getElementById('start-btn');
const hud = new DebugHud(document.getElementById('hud'));

const setStatus = (msg) => {
  statusEl.textContent = msg;
};

async function boot() {
  startBtn.disabled = true;
  try {
    setStatus('카메라를 켜는 중…');
    await startWebcam(video);

    setStatus('AI 모델을 불러오는 중… (처음엔 시간이 걸릴 수 있어요)');
    const [handTracker, faceTracker] = await Promise.all([
      createHandTracker(),
      createFaceTracker(),
    ]);

    const { renderer, scene, camera, screenToWorld } = createScene(canvas, video);
    const gestures = new Gestures();
    const bubbleFrame = new BubbleFrame(scene, screenToWorld);
    const bubbles = new BubbleManager(scene, screenToWorld);

    overlay.classList.add('hidden');
    runLoop({ renderer, scene, camera, handTracker, faceTracker, gestures, bubbleFrame, bubbles });
  } catch (err) {
    console.error(err);
    setStatus('⚠️ ' + (err?.message ?? '시작에 실패했습니다.') + ' 카메라 권한을 확인하고 다시 시도하세요.');
    startBtn.disabled = false;
  }
}

function runLoop(ctx) {
  const { renderer, scene, camera, handTracker, faceTracker, gestures, bubbleFrame, bubbles } = ctx;
  let last = performance.now();
  let frameCount = 0;
  let lastBlend = new Map();

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); // clamp big gaps (tab switch)
    last = now;
    const timeSec = now / 1000;

    let handLandmarks = [];
    if (video.readyState >= 2) {
      const ts = now; // performance.now() is monotonic -> valid video timestamps
      handLandmarks = handTracker.detect(video, ts).landmarks;
      // Face/mouth changes slowly; run it every other frame to save GPU.
      if (frameCount % 2 === 0) {
        lastBlend = faceTracker.detect(video, ts).blendshapes;
      }
    }
    frameCount++;

    const state = gestures.update(handLandmarks, lastBlend);

    bubbleFrame.update(state.frame, timeSec);
    bubbles.emit(state.frame, state.blowing, dt);
    bubbles.popWithHands(handLandmarks, state.hands, camera);
    bubbles.update(dt);

    hud.tick(dt);
    hud.render({
      hands: state.hands,
      frame: state.frame,
      blowScore: state.blowScore,
      blowing: state.blowing,
      bubbles: bubbles.count,
    });

    renderer.render(scene, camera);
  }

  requestAnimationFrame(frame);
}

startBtn.addEventListener('click', boot);
