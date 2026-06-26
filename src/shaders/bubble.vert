// Bubble vertex shader. Warps a unit icosphere into the selected shape and adds
// animated simplex-noise wobble (꿀렁꿀렁). Normals are recomputed analytically
// from the displaced surface so the fresnel/iridescence in the fragment shader
// reads correctly on the rippling membrane.
//
// `snoise(vec3)` is prepended from utils/noise.glsl at material-build time.

uniform float uTime;
uniform float uShapeId;   // 0 circle, 1 triangle, 2 square, 3 star
uniform float uNoiseAmp;  // wobble strength
uniform float uNoiseFreq; // wobble spatial frequency
uniform float uSpawn;     // 0..1, extra jiggle right after release (decays)
uniform float uSeed;      // per-bubble offset so bubbles wobble differently

varying vec3 vNormal;
varying vec3 vView;
varying vec3 vWorldPos;
varying float vFilm;      // surface-thickness proxy for the fragment shader

// Radius of the target cross-section at planar angle theta.
float shapeRadius(float theta) {
  if (uShapeId < 0.5) return 1.0; // circle
  if (uShapeId < 2.5) {           // triangle (n=3) or square (n=4)
    float n = (uShapeId < 1.5) ? 3.0 : 4.0;
    float seg = 6.28318530718 / n;
    float a = mod(theta, seg) - seg * 0.5;
    return cos(3.14159265 / n) / cos(a);
  }
  // 5-point star
  float spikes = abs(cos(2.5 * theta));
  return mix(0.4, 1.0, pow(spikes, 0.9));
}

// Final local-space position for a given unit direction on the sphere.
vec3 surfacePos(vec3 dir) {
  float theta = atan(dir.y, dir.x);
  float pr = shapeRadius(theta);
  float eq = pow(1.0 - abs(dir.z), 0.4); // stronger polygon profile (less easing) -> clearer shape
  float sxy = mix(1.0, pr, eq);
  vec3 shaped = vec3(dir.xy * sxy, dir.z);

  vec3 np = dir * uNoiseFreq + vec3(uSeed * 13.0);
  float n = snoise(np + vec3(0.0, 0.0, uTime * 0.6));
  float n2 = snoise(np * 2.3 + vec3(uTime * 0.9)) * 0.35;
  float wob = n + n2;
  float amp = uNoiseAmp * (1.0 + uSpawn * 1.5);
  float r = 1.0 + wob * amp;
  return shaped * r;
}

void main() {
  vec3 dir = normalize(position);
  vec3 p = surfacePos(dir);

  // Recompute the normal from two nearby surface samples (finite differences).
  vec3 ref = abs(dir.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(dir, ref));
  vec3 t2 = cross(dir, t1);
  float e = 0.02;
  vec3 pa = surfacePos(normalize(dir + t1 * e));
  vec3 pb = surfacePos(normalize(dir + t2 * e));
  vec3 nrm = normalize(cross(pa - p, pb - p));
  if (dot(nrm, dir) < 0.0) nrm = -nrm;

  // Thickness proxy: how far this point bulged from the ideal sphere.
  vFilm = length(p) - 1.0;

  vec4 worldPos = modelMatrix * vec4(p, 1.0);
  vWorldPos = worldPos.xyz;
  vNormal = normalize(mat3(modelMatrix) * nrm); // uniform scale assumed
  vView = normalize(cameraPosition - worldPos.xyz);

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
