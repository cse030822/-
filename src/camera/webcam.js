// Webcam capture. Returns the <video> element once it is streaming so it can be
// used both as a Three.js VideoTexture (mirror background) and as the input
// frame source for the MediaPipe landmarkers.

/**
 * Start the webcam and resolve when the first frame is available.
 * @param {HTMLVideoElement} video
 * @returns {Promise<HTMLVideoElement>}
 */
export async function startWebcam(video) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('이 브라우저는 카메라(getUserMedia)를 지원하지 않습니다.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: 'user',
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
  });

  video.srcObject = stream;
  await video.play();

  // Wait until the video has real dimensions, otherwise the texture and
  // landmarker get a 0x0 frame on the first tick.
  if (video.readyState < 2 || video.videoWidth === 0) {
    await new Promise((resolve) => {
      const onReady = () => {
        if (video.videoWidth > 0) {
          video.removeEventListener('loadeddata', onReady);
          resolve();
        }
      };
      video.addEventListener('loadeddata', onReady);
    });
  }

  return video;
}
