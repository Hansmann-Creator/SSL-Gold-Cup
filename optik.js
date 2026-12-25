/* How the picture is made: light that is worked out once (soft lamp shadows and ambient occlusion on table and board),
   and what happens to every frame afterwards: ambient occlusion in the corners, a lens that lets the room behind the
   table go soft, a glow round lights, motion blur on running discs. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const VIERECK = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (uniforms, fragmentShader, extra) => new THREE.ShaderMaterial(Object.assign({ uniforms, vertexShader: VIERECK, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false }, extra));
const eben = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); eben.frustumCulled = false;
const ebenCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), ebenSz = new THREE.Scene(); ebenSz.add(eben);
function zeichne(r, mat, ziel) { eben.material = mat; r.setRenderTarget(ziel); r.render(ebenSz, ebenCam); }

/* ---------- light worked out once ----------
   Seen from many directions of the sky, how often is a spot on the table hidden by something? That is its ambient
   occlusion. Seen from many spots of the lamp, how much of the lamp can it see? That is its soft shadow. A few
   directions are done per frame, so nobody waits for it; the picture settles within the first second. */
export const WIRFT = 1;                          // layer of everything that throws shade on table and board
export function backofen(renderer, scene, { C, TABLE_Y, TISCH, lampe }) {
  const NH = 72, NL = 40, rt = (w, h, o) => new THREE.WebGLRenderTarget(w, h, Object.assign({ depthBuffer: false, type: THREE.HalfFloatType, generateMipmaps: false }, o));
  const tiefe = rt(1024, 1024, { depthBuffer: true, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); tiefe.depthTexture = new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType);
  const B = C.R_DITCH, flaechen = { tisch: { rt: rt(1024, 1024), rect: new THREE.Vector4(TISCH.x0, TISCH.z0, TISCH.x1 - TISCH.x0, TISCH.z1 - TISCH.z0) }, brett: { rt: rt(1024, 1024), rect: new THREE.Vector4(-B, -B, 2 * B, 2 * B) } };
  const u = { tD: { value: tiefe.depthTexture }, uVP: { value: new THREE.Matrix4() }, uL: { value: new THREE.Vector4() }, uRect: { value: null }, uArt: { value: 0 }, uTeil: { value: new THREE.Vector3() }, uK: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) } };
  const mat = pass(u, `varying vec2 vUv; uniform highp sampler2D tD; uniform mat4 uVP; uniform vec4 uL, uRect, uK[8]; uniform float uArt; uniform vec3 uTeil;
    void main(){
      vec3 p = vec3(uRect.x + vUv.x * uRect.z, ${TABLE_Y.toFixed(3)}, uRect.y + vUv.y * uRect.w);
      if (uArt > .5) { float r = length(p.xz); p.y = r < ${C.R_HOLE.toFixed(3)} ? ${(-C.HOLE_DEPTH).toFixed(3)} : r < ${C.R_SURF.toFixed(3)} ? 0. : ${(-C.DITCH_DROP).toFixed(3)}; }
      vec3 l = uL.w > .5 ? normalize(uL.xyz - p) : uL.xyz;
      vec4 q = uVP * vec4(p + l * .28, 1.); vec3 s = q.xyz / q.w * .5 + .5;
      float frei = (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1.) ? 1. : step(s.z, texture2D(tD, s.xy).r + 2e-5);
      float k = 0.; for (int i = 0; i < 8; i++) { vec3 d = uK[i].xyz - p; float q2 = dot(d, d) + 6.; k += uK[i].w * d.y / (q2 * sqrt(q2)); }
      gl_FragColor = vec4(frei * uTeil.x, frei * uTeil.y, k * uTeil.z, uTeil.x);
    }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true });
  const nurTiefe = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  const ortho = new THREE.OrthographicCamera(-128, 128, 128, -128, 10, 420), persp = new THREE.PerspectiveCamera(88, 1, 60, 320), hier = new THREE.Vector3();
  for (const c of [ortho, persp]) c.layers.set(WIRFT);
  const teile = { uNH: { value: 0 }, uNL: { value: 0 } }, uFl = { value: 1 }; let i = -1;
  function schritt() {
    if (i < 0 || i >= NH + NL) return false;
    const altBG = scene.background, altEnv = scene.environment, altNebel = scene.fog, altAuto = renderer.shadowMap.needsUpdate, altZiel = renderer.getRenderTarget(), clr = renderer.autoClear;
    const n = i, licht = n % 14 >= 9 ? (((n / 14) | 0) * 5 + n % 14 - 9) : -1, hemi = licht < 0 ? ((n / 14) | 0) * 9 + n % 14 : -1; let cam;
    if (licht >= 0) { const a = licht * 2.39996, r = 13 * Math.sqrt((licht + 0.5) / NL); cam = persp; cam.position.copy(lampe).add(hier.set(Math.cos(a) * r, (((licht * 7) % NL) / NL - 0.5) * 6, Math.sin(a) * r)); u.uL.value.set(cam.position.x, cam.position.y, cam.position.z, 1); }
    else { const a = hemi * 2.39996, s = Math.sqrt((((hemi * 31) % NH) + 0.5) / NH) * 0.985, y = Math.sqrt(1 - s * s); cam = ortho; hier.set(Math.cos(a) * s, y, Math.sin(a) * s); u.uL.value.set(hier.x, hier.y, hier.z, 0); cam.position.copy(hier).multiplyScalar(215); }
    cam.up.set(0, 0, 1); cam.lookAt(0, 0, licht >= 0 ? 0 : -8); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
    scene.background = null; scene.environment = null; scene.fog = null; scene.overrideMaterial = nurTiefe; renderer.shadowMap.needsUpdate = false; renderer.autoClear = true;
    renderer.setRenderTarget(tiefe); renderer.clear(); renderer.render(scene, cam);
    scene.overrideMaterial = null; scene.background = altBG; scene.environment = altEnv; scene.fog = altNebel; renderer.autoClear = false;
    u.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); u.uTeil.value.set(licht < 0 ? 1 : 0, licht < 0 ? 0 : 1, i === 0 ? 1 : 0);
    for (const [name, f] of Object.entries(flaechen)) { u.uRect.value = f.rect; u.uArt.value = name === 'brett' ? 1 : 0; if (i === 0) { renderer.setRenderTarget(f.rt); renderer.setClearColor(0, 0); renderer.clear(); } zeichne(renderer, mat, f.rt); }
    if (licht < 0) teile.uNH.value++; else teile.uNL.value++;
    renderer.autoClear = clr; renderer.shadowMap.needsUpdate = altAuto; renderer.setRenderTarget(altZiel); i++; return true;
  }
  return {
    schritt, uFl, flaechen, fertig: () => i >= NH + NL,
    start(kerzen) { i = 0; teile.uNH.value = teile.uNL.value = 0; u.uK.value.forEach((k, j) => { const q = kerzen[j]; if (q) k.set(q[0], q[1] + 1.5, q[2], 1); else k.set(0, 0, 0, 0); }); },
    /* Lets a material read the finished light: name says which of the two pictures lies on it. */
    fuer(m, name) {
      const f = flaechen[name], tisch = name === 'tisch';
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { tBack: { value: f.rt.texture }, uBR: { value: f.rect }, uFl }, teile);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBW = (modelMatrix * vec4(position, 1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBW; uniform sampler2D tBack; uniform vec4 uBR; uniform float uNH, uNL, uFl;').replace('#include <aomap_fragment>', `
          vec4 bk = texture2D(tBack, (vBW.xz - uBR.xy) / uBR.zw); float bAO = uNH > .5 ? bk.r / uNH : 1., bL = uNL > .5 ? bk.g / uNL : 1.;
          bAO = mix(.1, 1., bAO); vec3 bFarb = mix(vec3(1., .82, .66), vec3(1.), bAO);
          reflectedLight.indirectDiffuse *= bAO * bFarb; reflectedLight.indirectSpecular *= bAO;
          #ifdef USE_CLEARCOAT
            clearcoatSpecularIndirect *= bAO * ${tisch ? '1.' : 'mix(bAO, 1., .4)'};
          #endif
          ${tisch ? `reflectedLight.directDiffuse *= mix(.16, 1., bL) * mix(.72, 1., bAO); reflectedLight.directSpecular *= bL;
          #ifdef USE_CLEARCOAT
            clearcoatSpecularDirect *= bL;
          #endif
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1., .47, .15) * bk.b * uFl * 26. * mix(.25, 1., bAO);` : 'reflectedLight.directDiffuse *= mix(.6, 1., bAO);'}`);
      };
      m.customProgramCacheKey = () => 'back-' + name; m.needsUpdate = true;
    }
  };
}

/* ---------- what happens to every frame ---------- */
export function nachbild(renderer, { RDISC, HDISC, HFOKUS }) {
  const H = THREE.HalfFloatType, rt = (o) => new THREE.WebGLRenderTarget(4, 4, Object.assign({ type: H, depthBuffer: false, generateMipmaps: false }, o));
  const bild = rt({ depthBuffer: true, samples: 4 }); bild.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const ao = rt({ type: THREE.UnsignedByteType }), ao2 = rt({ type: THREE.UnsignedByteType }), weich = rt(), g1 = rt(), g2 = rt(), g3 = rt(), g4 = rt();
  const uPI = { value: new THREE.Matrix4() }, uP = { value: new THREE.Matrix4() }, tD = { value: bild.depthTexture }, tB = { value: bild.texture }, uPx = { value: new THREE.Vector2() }, uFok = { value: new THREE.Vector3(150, 300, 12) };
  const LIES = 'varying vec2 vUv; uniform highp sampler2D tD; uniform mat4 uPI;\nvec3 ort(vec2 uv){ vec4 q = uPI * vec4(vec3(uv, texture2D(tD, uv).r) * 2. - 1., 1.); return q.xyz / q.w; }\n';
  const HEIL = 'vec3 heil(vec3 c){ return vec3(c.r > 0. ? min(c.r, 60.) : 0., c.g > 0. ? min(c.g, 60.) : 0., c.b > 0. ? min(c.b, 60.) : 0.); }\n';      // a single broken pixel (not a number) must not spread through the blurs
  /* Fur is made of thousands of loose hairs, so its depth is different in every picture. Whoever judges by depth would
     flicker there. Fur therefore leaves alpha 0 in the picture (modell.js), and neither ambient occlusion nor lens look at it. */
  const GLATT = 'float glatt(vec4 c){ return c.a > 0. ? min(c.a, 1.) : 0.; }\n';
  /* Ambient occlusion: twelve looks into the neighbourhood of every point, within 5 cm. */
  const mAO = pass({ tB, tD, uPI, uP, uPx }, LIES + GLATT + `uniform sampler2D tB; uniform mat4 uP; uniform vec2 uPx;
    void main(){
      vec3 p = ort(vUv); float fest = glatt(texture2D(tB, vUv)); if (-p.z > 260. || fest < .05) { gl_FragColor = vec4(1.); return; }
      vec2 e = uPx; vec3 r = ort(vUv + vec2(e.x, 0.)), l = ort(vUv - vec2(e.x, 0.)), o = ort(vUv + vec2(0., e.y)), n = ort(vUv - vec2(0., e.y));
      vec3 dx = abs(r.z - p.z) < abs(l.z - p.z) ? r - p : p - l, dy = abs(o.z - p.z) < abs(n.z - p.z) ? o - p : p - n, N = normalize(cross(dx, dy));
      const float R = 5.; float rad = min(R * uP[1][1] * .5 / -p.z, .16), as = uPx.y / uPx.x;
      ivec2 c = ivec2(gl_FragCoord.xy) & 3; float ph = float((c.x * 5 + c.y * 11 + c.x * c.y * 3) & 15) / 16., sum = 0.;
      for (int i = 0; i < 12; i++) { float t = (float(i) + .35 + ph * .65) / 12., a = (t * 3. + ph) * 6.28318; vec2 q = vUv + vec2(cos(a) / as, sin(a)) * rad * t; vec3 v = ort(q) - p; float d2 = dot(v, v), f = max(R * R - d2, 0.); sum += glatt(texture2D(tB, q)) * f * f * f * max(dot(v, N) - .03 - .0012 * -p.z, 0.) / (d2 + .06); }
      float k = max(0., 1. - sum * 5.2 / (R * R * R * R * R * R * 12.) * R * .55); gl_FragColor = vec4(vec3(mix(1., k, fest * (1. - smoothstep(200., 260., -p.z)))), 1.);
    }`);
  const mAO2 = pass({ tA: { value: ao.texture }, tD, uPI, uPx }, LIES + `uniform sampler2D tA; uniform vec2 uPx;
    void main(){ float z = ort(vUv).z, s = 0., w = 0.; for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 q = vUv + (vec2(x, y) + .5) * uPx; float g = exp(-abs(ort(q).z - z) * 1.2) + 1e-3; s += texture2D(tA, q).r * g; w += g; } gl_FragColor = vec4(vec3(s / w), 1.); }`);
  /* The lens is focused on the board. What lies behind the table is drawn as discs of light instead of points. */
  const mWeich = pass({ tB, tD, uPI, uPx, uFok }, LIES + HEIL + GLATT + `uniform sampler2D tB; uniform vec2 uPx; uniform vec3 uFok;
    float un(vec2 uv){ return uFok.z * smoothstep(uFok.x, uFok.y, -ort(uv).z); }
    void main(){ float c = un(vUv); vec4 hier = texture2D(tB, vUv); if (c < .4) { gl_FragColor = vec4(0.); return; }
      float w = glatt(hier) + .001; vec3 s = min(heil(hier.rgb), 6.) * w; float dr = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.283;
      for (int i = 1; i < 26; i++) { float r = sqrt(float(i) / 25.) * c, a = float(i) * 2.39996 + dr * .25; vec2 q = vUv + vec2(cos(a), sin(a)) * r * uPx; float g = smoothstep(r - 1., r + 1., un(q) + .5); vec4 t = texture2D(tB, q); g *= glatt(t); s += min(heil(t.rgb), 6.) * g; w += g; }
      float k = clamp(c - .4, 0., 1.); gl_FragColor = vec4(s / w * k, k); }`);
  const uQ = { value: null }, uQp = { value: new THREE.Vector2() }, uSchw = { value: 1 };
  const mRunter = pass({ tQ: uQ, uQp, uSchw }, HEIL + `varying vec2 vUv; uniform sampler2D tQ; uniform vec2 uQp; uniform float uSchw; vec3 h(vec2 o){ vec3 c = min(heil(texture2D(tQ, vUv + o * uQp).rgb), 24.); float l = max(c.r, max(c.g, c.b)); return uSchw > 0. ? c * max(l - uSchw, 0.) / (l + 1.) : c; }
    void main(){ gl_FragColor = vec4((h(vec2(0.)) * 4. + h(vec2(-1.)) + h(vec2(1.)) + h(vec2(1., -1.)) + h(vec2(-1., 1.))) / 8., 1.); }`);
  const mHoch = pass({ tQ: uQ, uQp }, `varying vec2 vUv; uniform sampler2D tQ; uniform vec2 uQp; vec3 h(float x, float y){ return texture2D(tQ, vUv + vec2(x, y) * uQp).rgb; }
    void main(){ gl_FragColor = vec4((h(-1., -1.) + h(1., -1.) + h(-1., 1.) + h(1., 1.) + 2. * (h(0., -1.) + h(0., 1.) + h(-1., 0.) + h(1., 0.)) + 4. * h(0., 0.)) / 16., 1.); }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
  /* The last step also blurs running discs. For every pixel near one: how much of the time the shutter was open did the
     disc cover it? The path is followed on the board itself, so the streak lies flat on the wood, in true perspective. */
  const uVP = { value: new THREE.Matrix4() }, uVPI = { value: new THREE.Matrix4() }, uN = { value: 0 }, uC = { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uW = { value: [0, 1, 2, 3].map(() => new THREE.Vector2()) }, uStufe = { value: 2 };
  const mEnde = pass({ tB, tA: { value: ao2.texture }, tW: { value: weich.texture }, tG: { value: g1.texture }, uVP, uVPI, uN, uC, uW, uStufe, uZ: { value: 0 } }, HEIL + GLATT + `varying vec2 vUv; uniform sampler2D tB, tA, tW, tG; uniform mat4 uVP, uVPI; uniform int uN; uniform vec3 uC[4]; uniform vec2 uW[4]; uniform float uStufe, uZ;
    vec3 roh(vec2 uv){ vec4 t = texture2D(tB, uv); vec3 c = heil(t.rgb); if (uStufe > 1.5) { float a = texture2D(tA, uv).r; c *= mix(vec3(a) * vec3(1., .93, .86) , vec3(1.), a); vec4 w = texture2D(tW, uv); w *= glatt(t); c = c * (1. - w.a) + w.rgb; } return c; }
    vec2 bei(vec3 p){ vec4 q = uVP * vec4(p, 1.); return q.xy / q.w * .5 + .5; }
    void main(){
      vec3 c = roh(vUv);
      if (uN > 0) {
        vec4 a = uVPI * vec4(vUv * 2. - 1., -1., 1.), b = uVPI * vec4(vUv * 2. - 1., 1., 1.); vec3 o = a.xyz / a.w, d = normalize(b.xyz / b.w - o);
        for (int i = 0; i < 4; i++) { if (i >= uN) break;
          vec3 m = uC[i]; vec2 v = uW[i]; vec3 t = o + d * ((m.y + ${(HDISC / 2).toFixed(2)} - o.y) / d.y), u = o + d * ((m.y - ${(HDISC / 2).toFixed(2)} - o.y) / d.y);
          if (length(t.xz - m.xz) > ${(RDISC * 2.2).toFixed(2)} + length(v)) continue;
          bool jetzt = min(length(t.xz - m.xz), length(u.xz - m.xz)) < ${RDISC.toFixed(2)}; vec3 s = vec3(0.); float n = 0.;
          for (int j = 0; j < 10; j++) { vec2 e = v * (float(j) + .5) / 10.; vec2 k = m.xz - e; if (min(length(t.xz - k), length(u.xz - k)) < ${(RDISC - 0.03).toFixed(2)}) { s += roh(bei(vec3(t.x + e.x, t.y, t.z + e.y))); n += 1.; } }
          if (n > 0.) c = jetzt ? mix(c, s / n, .75) : mix(c, s / n, n / 10.);
        }
      }
      if (uStufe > .5) c += texture2D(tG, vUv).rgb * .2;
      gl_FragColor = vec4(max(c, 0.), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(52.9829 * fract(dot(gl_FragCoord.xy + uZ, vec2(.06711056, .00583715)))) - .5) * .012;
    }`, { toneMapped: true });
  const gr = new THREE.Vector2(), alt = new THREE.Vector2(), sw = new THREE.Vector3(); let kaputt = false, geprueft = 0, ka = 0;
  function groesse() {
    renderer.getDrawingBufferSize(gr); if (gr.equals(alt)) return; alt.copy(gr); const s = (t, k) => t.setSize(Math.max(2, Math.ceil(gr.x / k)), Math.max(2, Math.ceil(gr.y / k)));
    s(bild, 1); s(ao, 2); s(ao2, 2); s(weich, 2); s(g1, 4); s(g2, 8); s(g3, 16); s(g4, 32); uPx.value.set(2 / gr.x, 2 / gr.y);
  }
  return {
    stufe: 2,                                    // 2 everything, 1 without ambient occlusion and lens, 0 only the bare picture
    ok: () => !kaputt,
    /* laeufer: discs that move, as [mesh]; each remembers where it was one frame ago. */
    zeichne(scene, cam, dt, laeufer) {
      if (kaputt) { scene.traverse((o) => { if (o.material && o.material.userData && o.material.userData.fell) o.material.blendDstAlpha = THREE.OneFactor; }); renderer.setRenderTarget(null);      // straight to the screen fur must stay opaque
        renderer.render(scene, cam); return; }
      groesse(); renderer.setRenderTarget(bild); renderer.render(scene, cam);
      uP.value.copy(cam.projectionMatrix); uPI.value.copy(cam.projectionMatrixInverse); uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); uVPI.value.copy(uVP.value).invert();
      let n = 0; const schnell = [];
      for (const m of laeufer) { const p = m.userData.vorher; if (p && m.visible) { let x = m.position.x - p.x, z = m.position.z - p.z, l = Math.hypot(x, z); if (l > 0.12 && l < 14 && Math.abs(m.position.y - p.y) < 0.4) { const k = 0.85 * Math.min(1, 5 / l); schnell.push([l, m.position, x * k, z * k]); } p.copy(m.position); } else m.userData.vorher = m.position.clone(); }
      schnell.sort((a, b) => b[0] - a[0]); for (const s of schnell.slice(0, 4)) { uC.value[n].copy(s[1]); uW.value[n].set(s[2], s[3]); n++; } uN.value = n; uStufe.value = this.stufe; mEnde.uniforms.uZ.value = (ka = (ka + 1) % 8) * 5.588;
      const auto = renderer.autoClear; renderer.autoClear = false;
      if (this.stufe > 1) {
        zeichne(renderer, mAO, ao); zeichne(renderer, mAO2, ao2);
        const f = sw.set(0, 0, -HFOKUS).distanceTo(cam.position); uFok.value.set(f + 25, f + 330, gr.y * 0.0021); zeichne(renderer, mWeich, weich);
      }
      if (this.stufe > 0) {
        const r = (q, z, s) => { uQ.value = q.texture; uQp.value.set(1 / q.width, 1 / q.height); uSchw.value = s; zeichne(renderer, mRunter, z); }, h = (q, z) => { uQ.value = q.texture; uQp.value.set(1 / q.width, 1 / q.height); zeichne(renderer, mHoch, z); };
        r(bild, g1, 1.7); r(g1, g2, 0); r(g2, g3, 0); r(g3, g4, 0); h(g4, g3); h(g3, g2); h(g2, g1);
      }
      zeichne(renderer, mEnde, null); renderer.autoClear = auto;
      if (geprueft < 2) {                        // a graphics chip that cannot do this shows black: then draw the plain way
        geprueft++; const gl = renderer.getContext(), b = new Uint8Array(4 * 9); gl.readPixels((gr.x / 2) | 0, (gr.y / 2) | 0, 3, 3, gl.RGBA, gl.UNSIGNED_BYTE, b);
        let sum = 0; for (let i = 0; i < 36; i++) if (i % 4 < 3) sum += b[i]; if (sum === 0) { kaputt = true; this.zeichne(scene, cam, dt, laeufer); }
      }
    }
  };
}
