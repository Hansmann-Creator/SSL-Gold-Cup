/* Modellierte Teile der Figuren: entpackt die Netze aus modell-*.js (erzeugt in werkstatt/figuren) und zieht ihnen ein Fell über.
   Das Fell besteht aus mehreren hauchdünnen Schalen übereinander, aus denen Haare ausgestanzt sind; jede Schale ist eine Instanz desselben Netzes. */
const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
export function netz(THREE, d, spiegel = false) {
  const g = new THREE.BufferGeometry(), q = new Uint16Array(bytes(d.p)), nn = new Int8Array(bytes(d.n)), c8 = new Uint8Array(bytes(d.c)), t = new Uint16Array(bytes(d.t)), n = d.v, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), K = new THREE.Color(), m = spiegel ? -1 : 1;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { P[i * 3 + k] = d.lo[k] + q[i * 3 + k] / 65535 * (d.hi[k] - d.lo[k]); N[i * 3 + k] = nn[i * 3 + k] / 127; }
    P[i * 3] *= m; N[i * 3] *= m;
    const ao = 0.35 + 0.65 * c8[i * 4 + 3] / 255; K.setRGB(c8[i * 4] / 255, c8[i * 4 + 1] / 255, c8[i * 4 + 2] / 255, THREE.SRGBColorSpace);
    C[i * 3] = K.r * ao ** 0.8; C[i * 3 + 1] = K.g * ao; C[i * 3 + 2] = K.b * ao ** 1.1;      // in den Falten wird es wärmer, nicht nur dunkler
  }
  if (spiegel) for (let i = 0; i < t.length; i += 3) { const a = t[i]; t[i] = t[i + 1]; t[i + 1] = a; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(t, 1));
  if (d.f) { const f = new Int8Array(bytes(d.f)), F = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) F[i] = f[i] / 127 * (i % 4 ? 1 : m); g.setAttribute('fell', new THREE.BufferAttribute(F, 4)); }
  if (d.si) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(bytes(d.si)), 4)); const w = new Uint8Array(bytes(d.sw)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true)); }
  return g;
}
/* laenge: cm bei Fellwert 1; dichte: Haare je cm; hebe: Abstand der untersten Schale zur Haut; tiefe: Helligkeit am Haaransatz; kamm: wie stark die Haare liegen */
export function fell(THREE, geo, { lagen = 10, laenge = 2.2, dichte = 2.9, kamm = 0.8, farbe = '#ffffff', glanz = 0.5, hebe = 0, tiefe = 0.66 } = {}) {
  const mat = new THREE.MeshPhysicalMaterial({ color: farbe, vertexColors: true, roughness: 0.8, sheen: glanz, sheenRoughness: 0.45, sheenColor: new THREE.Color('#ffe2c4'), alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor });      // die Deckung steuert nur die Kantenglättung; Alpha 0 im Bild heißt „hier ist Fell“, siehe optik.js
  mat.userData.fell = true;
  mat.onBeforeCompile = (s) => {
    s.uniforms.uL = { value: laenge }; s.uniforms.uD = { value: dichte }; s.uniforms.uK = { value: kamm }; s.uniforms.uH = { value: hebe }; s.uniforms.uT = { value: tiefe };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 fell; uniform float uL, uK, uH; varying vec3 vB; varying float vH; varying float vF;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n float hh = (float(gl_InstanceID) + 1.) / ${lagen.toFixed(1)}; objectNormal = normalize(objectNormal + fell.xyz * .35 * uK * hh);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vB = position; vH = hh; vF = fell.w; transformed += normal * uH * step(.1, fell.w) + (normal * (1. - .35 * uK * hh) + fell.xyz * uK * hh) * hh * uL * max(fell.w, 0.) + vec3(0., -.12, 0.) * hh * hh * uL * fell.w;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uD, uT; varying vec3 vB; varying float vH; varying float vF;
      float hs(vec3 p) { p = fract(p * .3183099 + vec3(.1, .27, .53)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q = vB * uD, c = floor(q), e = fract(q) - .5; e += (vec3(hs(c), hs(c + 7.1), hs(c + 3.7)) - .5) * .5; float lg = .45 + .55 * hs(c + 1.3), br = .66 * (1. - vH / lg);
      float weit = smoothstep(.6, 1.6, 1.1 * max(length(dFdx(q)), length(dFdy(q)))), w = .09 + .3 * weit, deck = vH > lg ? 0. : smoothstep(br + w, br - w, length(e));      // aus der Ferne verschmelzen die Haare
      float frei = max(0., 1. - vH); deck = mix(deck, .75 * frei * frei, weit); if (vF < .1) deck = 0.; if (!(deck >= .1)) discard; diffuseColor.a = deck;
      float tief = smoothstep(.0, .35, vF); diffuseColor.rgb *= mix(1., mix(uT, 1.14, pow(clamp(vH, 0., 1.), .7)), tief) * mix(1., .88 + .24 * hs(c + 5.9), 1. - weit);`);
  };
  mat.customProgramCacheKey = () => 'fell' + lagen;
  const m = new THREE.InstancedMesh(geo, mat, lagen), E = new THREE.Matrix4(); for (let i = 0; i < lagen; i++) m.setMatrixAt(i, E);
  m.frustumCulled = false; m.receiveShadow = true; return m;
}
