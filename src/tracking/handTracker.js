// MediaPipe HandLandmarker wrapper. Tracks up to two hands in VIDEO mode and
// returns the raw normalized landmarks for gesture analysis.

import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const WASM_PATH =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export async function createHandTracker() {
  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
  let landmarker = await HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  }).catch(async (err) => {
    // Some machines fail to init the GPU delegate; fall back to CPU.
    console.warn('HandLandmarker GPU init failed, retrying on CPU.', err);
    return HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numHands: 2,
    });
  });

  return {
    /**
     * @param {HTMLVideoElement} video
     * @param {number} timestampMs
     * @returns {{landmarks: Array, handedness: Array}}
     */
    detect(video, timestampMs) {
      if (!landmarker) return { landmarks: [], handedness: [] };
      const res = landmarker.detectForVideo(video, timestampMs);
      return {
        landmarks: res.landmarks ?? [],
        handedness: res.handednesses ?? res.handedness ?? [],
      };
    },
    close() {
      landmarker?.close();
      landmarker = null;
    },
  };
}
