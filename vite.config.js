import { defineConfig } from 'vite';

// Three.js + MediaPipe media-art. The .glsl shaders are loaded as raw strings
// (see ?raw imports in src/scene/bubble.js), which Vite supports natively.
export default defineConfig({
  server: {
    host: true, // expose on LAN so you can test the webcam from other devices
    open: true,
  },
  // MediaPipe ships large wasm assets; don't pre-bundle them.
  optimizeDeps: {
    exclude: ['@mediapipe/tasks-vision'],
  },
});
