// MediaPipe FaceLandmarker wrapper. We only care about the blendshapes that
// describe a "blowing" mouth — mouthPucker / mouthFunnel — so we enable
// blendshape output and ignore the geometry.

import { FilesetResolver, FaceLandmarker } from '@mediapipe/tasks-vision';

const WASM_PATH =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export async function createFaceTracker() {
  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
  let landmarker = await FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
    runningMode: 'VIDEO',
    numFaces: 1,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: false,
  }).catch(async (err) => {
    console.warn('FaceLandmarker GPU init failed, retrying on CPU.', err);
    return FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numFaces: 1,
      outputFaceBlendshapes: true,
    });
  });

  return {
    /**
     * @param {HTMLVideoElement} video
     * @param {number} timestampMs
     * @returns {{blendshapes: Map<string, number>, hasFace: boolean}}
     */
    detect(video, timestampMs) {
      const out = { blendshapes: new Map(), hasFace: false };
      if (!landmarker) return out;
      const res = landmarker.detectForVideo(video, timestampMs);
      const cats = res.faceBlendshapes?.[0]?.categories;
      if (cats) {
        out.hasFace = true;
        for (const c of cats) out.blendshapes.set(c.categoryName, c.score);
      }
      return out;
    },
    close() {
      landmarker?.close();
      landmarker = null;
    },
  };
}
