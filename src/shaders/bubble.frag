// Bubble fragment shader. Thin-film interference (무지개빛 간섭) + fresnel-driven
// translucency so the membrane is near-invisible head-on and glows iridescent at
// grazing angles, like a real soap bubble.
//
// `snoise(vec3)` is prepended from utils/noise.glsl at material-build time.

uniform float uTime;
uniform float uOpacity;     // global fade (spawn-in / pop-out)
uniform float uFilmScale;   // maps thickness proxy -> interference phase
uniform vec3  uLightDir;    // for a soft specular glint

varying vec3 vNormal;
varying vec3 vView;
varying vec3 vWorldPos;
varying float vFilm;

// iq-style cosine palette, then washed toward white for a cute candy pastel.
vec3 iridescence(float t) {
  vec3 c = 0.5 + 0.5 * cos(6.28318 * (vec3(1.0, 0.93, 0.72) * t) + vec3(0.0, 1.8, 3.6));
  return mix(c, vec3(1.0), 0.32);
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vView);
  float ndv = clamp(dot(N, V), 0.0, 1.0);

  // Fresnel: thin bright rim (grazing) is where the soap film shows; transparent centre.
  float fres = pow(1.0 - ndv, 3.2);

  // Thin-film interference: phase from membrane thickness + view angle, with a
  // little animated noise so the colours drift and swirl over the surface.
  float swirl = snoise(vWorldPos * 2.0 + vec3(0.0, 0.0, uTime * 0.25)) * 0.5;
  float thickness = vFilm * uFilmScale + swirl;
  float phase = thickness + (1.0 - ndv) * 1.4 + uTime * 0.05;
  vec3 iri = iridescence(phase);

  // Cute cartoon gloss: big soft highlight + tiny sparkle + a crisp glossy specular.
  float hi = smoothstep(0.6, 0.99, dot(N, normalize(vec3(-0.45, 0.6, 0.72))));
  float sparkle = smoothstep(0.985, 1.0, dot(N, normalize(vec3(0.5, -0.32, 0.78))));
  vec3 H = normalize(V + normalize(uLightDir));
  float spec = pow(clamp(dot(N, H), 0.0, 1.0), 120.0);

  // Soft pink candy rim.
  vec3 rimTint = mix(vec3(1.0, 0.78, 0.92), iri, 0.5);

  vec3 color = iri * 0.28 + rimTint * fres + vec3(hi) * 0.8 + vec3(spec) + vec3(sparkle);
  float alpha = (0.05 + 0.62 * fres + hi * 0.8 + spec * 0.7 + sparkle) * uOpacity;

  gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
}
