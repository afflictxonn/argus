/* Argus — shaders GLSL (WebGL1)
 *
 * Passo 1 (eye): roda numa textura de cols×rows (1 texel = 1 célula de caractere).
 *   Calcula, para o centro de cada célula, um olho 3D esférico e grava:
 *     R = luminância (escolhe o glifo)   G = "sangue" (mistura base→accent)
 *   Três designs, escolhidos por uStyle:
 *     0 = Clássico: minimalista (íris lisa, um brilho, só o contorno das pálpebras)
 *     1 = Beast: íris enorme com estrias vermelhas, anel escuro no limbo, pupila
 *         dilatada e brilhante, esclera injetada e pele texturizada
 *     2 = Ghoul: esclera negra e lustrosa, íris vermelha em anéis concêntricos,
 *         pupila em alvo e veias vermelhas que saem da íris e pulsam
 *   Em volta do olho (uAround, vale para todos): veias, tentáculos, rachaduras ou chamas.
 * Passo 2 (ascii): tela cheia. Para cada pixel descobre a célula, lê o texel do
 *   passo 1, escolhe o glifo no atlas e pinta — com glitch, scanlines e cintilação.
 */
(function () {
  'use strict';
  const V = window.Argus;

  const common = `
precision highp float;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
`;

  V.shaders = {
    vert: `
attribute vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }
`,

    eye: common + `
uniform vec2  uScreen;   // px do canvas
uniform vec2  uCell;     // px por célula
uniform float uTime;
uniform vec2  uGaze;     // yaw, pitch (rad)
uniform float uPupil;    // 0 contraída .. 1 dilatada
uniform float uOpen;     // abertura das pálpebras (piscadas, sono)
uniform float uSlit;     // 0 redonda .. 1 fenda
uniform float uScale;
uniform float uVeins;
uniform float uThreat;
uniform vec2  uOffset;
uniform float uSeed;
uniform float uStyle;    // 0 clássico, 1 beast
uniform float uIris;     // escala da íris
uniform float uLid;      // abertura máxima das pálpebras
uniform float uVignette; // força da vinheta em volta do olho
uniform float uAround;   // 0 nada, 1 veias, 2 tentáculos, 3 rachaduras, 4 chamas
uniform float uAroundAmt;// quantidade/alcance do efeito em volta

const mat2 ROT = mat2(1.6, 1.2, -1.2, 1.6);
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * noise(p); p = ROT * p; a *= 0.5; } return v; }
// distância aproximada até a isolinha noise=0.5 (linhas finas e de largura constante)
float isoDist(vec2 p){
  float n = noise(p);
  float e = 0.01;
  vec2 gr = vec2(noise(p + vec2(e, 0.0)) - n, noise(p + vec2(0.0, e)) - n) / e;
  return abs(n - 0.5) / max(length(gr), 0.05);
}
vec3 rotY(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); }
vec3 rotX(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
float gauss(float x, float w){ return exp(-(x * x) / (w * w)); }
// raios sinuosos que nascem em r0 e afinam até sumir (veias)
//   ang: ângulo 0..1   r: raio que mede o comprimento   rw: raio "real" para a largura
//   warp: quanto cada raio serpenteia (em setores)
float rays(float ang, float r, float rw, float r0, float n, float seed, float len, float w0, float warp){
  n = floor(n);
  vec2 cs = vec2(cos(ang * 6.2832), sin(ang * 6.2832));
  float a = ang * n + (fbm(cs * 1.7 + vec2(r * 0.8 + seed, seed * 0.37)) - 0.5) * warp
          + (noise(cs * n * 0.16 + vec2(r * 6.0 + seed, 0.0)) - 0.5) * 0.35 * warp;
  float id = mod(floor(a), n);
  float f = fract(a) - 0.5 + (hash(vec2(id, seed)) - 0.5) * 0.4;
  float k = (r - r0) / (len * (0.35 + 0.65 * hash(vec2(id + 7.0, seed))));
  float d = abs(f) * 6.2832 / n * rw;
  float w = w0 * (1.0 - 0.8 * clamp(k, 0.0, 1.0));
  return smoothstep(w, w * 0.35, d) * step(0.0, k) * (1.0 - smoothstep(0.75, 1.0, k));
}

void main(){
  vec2 cell = floor(gl_FragCoord.xy);
  vec2 px = (cell + 0.5) * uCell;
  vec2 sp = (px - 0.5 * uScreen) / (0.5 * uScreen.y);
  vec2 p = (sp - uOffset) / uScale;
  bool ghoul = uStyle > 1.5;
  bool beast = uStyle > 0.5 && !ghoul;
  bool big = uStyle > 0.5;   // Beast e Ghoul: olho mais aberto, brilho pequeno

  /* ---------------- pálpebras (amêndoa) ---------------- */
  float W  = 1.55;
  float t  = p.x / W;
  float tt = clamp(1.0 - t * t, 0.0, 1.0);
  float hUp = (ghoul ? 0.74 : big ? 0.70 : 0.62) * uLid;
  float hLo = (ghoul ? 0.55 : big ? 0.50 : 0.46) * uLid;
  float upOpen = hUp * pow(tt, ghoul ? 0.55 : big ? 0.62 : 0.75) + uGaze.y * 0.14 * tt;
  float loOpen = -hLo * pow(tt, 0.85) + uGaze.y * 0.05 * tt;
  float closed = loOpen * 0.72;
  float upper = mix(closed, upOpen, uOpen);
  float lower = mix(closed, loOpen, smoothstep(0.0, 0.35, uOpen));
  float dUp = upper - p.y;   // >0 abaixo da pálpebra superior
  float dLo = p.y - lower;   // >0 acima da inferior
  float dIn = min(dUp, dLo);
  float inEye = smoothstep(-0.006, 0.006, dIn) * step(abs(t), 1.0);

  /* ---------------- globo ocular ---------------- */
  float R = 1.65;
  vec3 n = vec3(p / R, 0.0);
  n.z = sqrt(max(0.0, 1.0 - dot(n.xy, n.xy)));
  vec3 nl = rotX(rotY(n, -uGaze.x), uGaze.y);     // normal no espaço do olho
  float irisA = (beast ? 0.47 : ghoul ? 0.25 : 0.40) * uIris;
  float ir = acos(clamp(nl.z, -1.0, 1.0)) / irisA; // 0 centro .. 1 limbo
  vec2 q = nl.xy / sin(irisA);
  float phi = atan(nl.y, nl.x);
  float front = step(0.0, nl.z);

  // pupila: redonda -> fenda vertical (a Beast vive dilatada; a Ghoul é um alvo pequeno)
  float pc = clamp(uPupil, 0.0, 1.0);
  float pr = beast ? mix(0.34, 0.82, pc) : ghoul ? mix(0.24, 0.46, pc) : mix(0.18, 0.80, pc);
  vec2 ps = pr * vec2(mix(1.0, 0.17, uSlit), mix(1.0, 1.22, uSlit));
  vec2 pq = q / ps;
  float dp = length(pq);
  float pEdge = pr * mix(1.0, 0.45, uSlit);
  float rr = clamp((ir - pEdge) / max(0.05, 1.0 - pEdge), 0.0, 1.0); // 0 borda da pupila .. 1 limbo

  vec3 L = normalize(vec3(-0.45, 0.55, 0.9));
  float irisLum, irisHue, sclLum, sclHue;

  if (ghoul) {
    // kakugan: íris pequena e incandescente, anel escuro em volta da pupila e núcleo aceso
    vec2 cs = vec2(cos(phi), sin(phi));
    float fib = 0.5 + 0.5 * sin(phi * 40.0 + fbm(cs * 4.0 + ir * 2.0 + uSeed) * 8.0);
    irisLum = 0.76 + 0.16 * fib * smoothstep(0.35, 0.75, ir);
    irisLum *= 1.0 - 0.45 * gauss(ir - 0.66, 0.06);                        // anel concêntrico mais escuro
    irisLum = max(irisLum, gauss(ir - 0.88, 0.06));                        // aro aceso
    irisLum *= 1.0 - 0.95 * smoothstep(0.50, 0.62, dp) * (1.0 - smoothstep(1.0, 1.15, dp)); // anel escuro da pupila
    irisLum = max(irisLum, 1.0 - smoothstep(0.32, 0.50, dp));              // núcleo incandescente
    irisHue = 1.0 - 0.30 * (1.0 - smoothstep(0.0, 0.40, dp));              // o núcleo puxa para o claro
    // esclera preta como vidro: vazia, só um reflexo no alto
    vec2 gd = (p - vec2(-0.55, 0.30)) * vec2(0.7, 1.5);
    sclLum = 0.01 + 0.30 * exp(-dot(gd, gd) / 0.03);
    sclHue = 0.5;
    // brilho vermelho em volta da íris
    float halo = 0.34 * exp(-max(ir - 1.0, 0.0) * 8.0) * (0.85 + 0.15 * sin(uTime * 2.4)) * (1.0 + 0.5 * uThreat);
    // veias finas e tortas que saem da íris e se ramificam
    float rq = length(q);
    float aq = atan(q.y, q.x) / 6.2832 + 0.5;
    float rw = rq * sin(irisA) * R;
    float vein = rays(aq, rq, rw, 0.95, 9.0 + 7.0 * uVeins, uSeed, 1.6 + 2.6 * uVeins, 0.022, 0.6);
    vein = max(vein, 0.8 * rays(aq, rq, rw, 1.6, 22.0, uSeed + 3.1, 0.9 + 1.4 * uVeins, 0.015, 1.0));
    vein *= clamp(0.85 + 0.15 * sin(uTime * 2.4 - rq * 1.5) + uThreat * 0.4, 0.0, 1.3);
    float glow = max(halo, vein * 0.82);
    sclLum = max(sclLum, glow);
    sclHue = mix(sclHue, 1.0, smoothstep(0.03, 0.15, glow));
  } else if (!beast) {
    // íris: gradiente radial liso com o limbo escurecido
    irisLum = mix(0.78, 0.48, smoothstep(0.15, 1.0, ir));
    irisLum *= 1.0 - 0.55 * smoothstep(0.80, 1.0, ir);
    irisHue = clamp(0.60 + 0.30 * smoothstep(0.3, 1.0, ir) + uThreat * 0.30, 0.0, 1.0);
    // esclera: só sombreamento esférico; o vermelho aparece de leve nas bordas
    sclLum = 0.90 * (0.62 + 0.38 * max(dot(n, L), 0.0));
    sclHue = clamp(smoothstep(1.6, 3.4, ir) * 0.45 * (uVeins + uThreat), 0.0, 1.0);
  } else {
    // íris: base clara com estrias vermelhas largas em cunha, fibras finas e manchas
    vec2 cs = vec2(cos(phi), sin(phi));
    float wedge = 0.5 + 0.5 * sin(phi * 15.0 + fbm(cs * 3.0 + rr * 1.4 + uSeed) * 9.0);
    float streak = smoothstep(0.45, 0.85, wedge) * smoothstep(0.0, 0.25, rr);
    float fine = 0.5 + 0.5 * sin(phi * 96.0 + fbm(cs * 6.0 + rr * 3.0 + uSeed * 0.7) * 14.0);
    float blot = smoothstep(0.52, 0.80, fbm(q * 4.5 + uSeed * 2.0));
    irisLum = 0.58 + 0.30 * fine + 0.10 * streak - 0.10 * blot;
    irisLum *= smoothstep(0.98, 1.20, dp);                       // aro escuro na borda da pupila
    irisLum *= 1.0 - 0.96 * smoothstep(0.80, 0.93, ir);          // anel negro grosso no limbo
    irisHue = clamp(0.12 + 0.95 * streak + 0.55 * blot + 0.25 * fine * rr + uThreat * 0.30, 0.0, 1.0);
    // esclera injetada: veias + manchas de sangue que acompanham a rotação do olho
    sclLum = 0.95 * (0.55 + 0.45 * max(dot(n, L), 0.0));
    vec2 vp = nl.xy * 2.6 + vec2(uSeed, 1.7);
    vp += (vec2(fbm(vp * 1.7), fbm(vp * 1.7 + 5.2)) - 0.5) * 0.9;
    float l1 = 1.0 - smoothstep(0.04, 0.10, isoDist(vp));
    vec2 vp2 = nl.xy * 6.0 + vec2(11.0, uSeed);
    vp2 += (vec2(fbm(vp2), fbm(vp2 + 3.1)) - 0.5) * 1.2;
    float l2 = 1.0 - smoothstep(0.05, 0.12, isoDist(vp2));
    float patches = smoothstep(0.50, 0.78, fbm(nl.xy * 4.0 + uSeed + 7.0));
    float vv = clamp(((l1 + 0.7 * l2) * smoothstep(1.0, 1.5, ir) + 0.9 * patches * smoothstep(0.95, 1.3, ir)) * (uVeins * 1.3 + uThreat * 0.9), 0.0, 1.0);
    sclHue = clamp(vv * 1.4 + smoothstep(1.7, 3.2, ir) * 0.45 * (uVeins + uThreat), 0.0, 1.0);
    sclLum = mix(sclLum, sclLum * 0.80, vv);
    sclLum *= 0.80 + 0.20 * noise(nl.xy * 30.0);
  }

  float irisMask  = (1.0 - smoothstep(0.96, 1.04, ir)) * front;
  float pupilMask = ghoul ? 0.0 : (1.0 - smoothstep(0.92, 1.0, dp)) * irisMask; // a Ghoul desenha a pupila na íris
  float eLum = mix(sclLum, irisLum, irisMask);
  float eHue = mix(sclHue, irisHue, irisMask);

  // pupila: na Beast é uma esfera negra brilhante
  float pupilLum = 0.0;
  if (beast) {
    vec3 pn = vec3(pq, sqrt(max(0.0, 1.0 - dot(pq, pq))));
    pupilLum = 0.02 + 0.16 * pow(max(dot(pn, normalize(vec3(-0.5, 0.6, 0.65))), 0.0), 5.0);
  }
  eLum = mix(eLum, pupilLum, pupilMask);
  eHue *= 1.0 - pupilMask;
  if (beast) eLum *= 1.0 - 0.75 * gauss(ir - 1.04, 0.07) * front; // sombra logo fora do limbo

  // brilho na córnea
  vec3 g = rotY(rotX(vec3(0.0, 0.0, 1.0), -uGaze.y), uGaze.x);
  vec2 ic = g.xy * R;
  vec2 h1 = p - (ic + (beast ? vec2(-0.02, 0.03) : ghoul ? vec2(-0.12, 0.10) : vec2(-0.12, 0.14)));
  float spec = exp(-dot(h1, h1) / (ghoul ? 0.0006 : big ? 0.0009 : 0.0016));
  if (beast) { vec2 h2 = p - (ic + vec2(0.06, -0.05)); spec += 0.45 * exp(-dot(h2, h2) / 0.00025); }
  eLum = max(eLum, spec);
  eHue *= 1.0 - clamp(spec, 0.0, 1.0);

  /* ---------------- pálpebras e pele ---------------- */
  float skin, skinHue;
  if (!beast) {
    eLum *= 0.30 + 0.70 * smoothstep(0.0, 0.15, dUp);
    // fora do olho o fundo fica vazio: só a linha das pálpebras e uma dobra sutil
    float ends = smoothstep(1.02, 0.85, abs(t));
    float rim = (gauss(dUp, ghoul ? 0.034 : 0.026) + 0.8 * gauss(dLo, ghoul ? 0.03 : 0.022)) * ends;
    float crease = gauss(p.y - (upOpen + 0.14 * tt + 0.04), 0.02) * tt * 0.35 * uOpen;
    skin = clamp(0.55 * rim + crease, 0.0, 0.6);
    // Ghoul: olheira funda embaixo do olho
    if (ghoul) skin = max(skin, gauss(p.y - (loOpen - 0.13 * tt - 0.03), 0.022) * tt * 0.4 * smoothstep(0.0, 0.3, uOpen));
    skinHue = ghoul ? 0.2 : 0.35;
  } else {
    // sombra grossa das pálpebras por dentro
    float ao = smoothstep(0.0, 0.12, dUp) * (0.45 + 0.55 * smoothstep(0.0, 0.07, dLo));
    eLum *= 0.10 + 0.90 * ao;
    float car = smoothstep(-0.80, -0.97, t);                    // carúncula
    eHue = mix(eHue, 0.95, car * 0.85);
    eLum = mix(eLum, 0.35 + 0.30 * noise(p * 30.0), car * 0.9);
    // pele rugosa e granulada, com dobras e olheira
    float wr = fbm(p * vec2(2.4, 7.0) + uSeed);
    float pores = noise(p * 48.0 + uSeed);
    skin = 0.05 + 0.50 * smoothstep(0.32, 0.82, wr) + 0.38 * smoothstep(0.62, 0.96, pores);
    float crease = p.y - (upOpen + 0.13 * tt + 0.03);
    skin += 0.30 * gauss(crease, 0.024) * tt;
    skin -= 0.30 * gauss(crease + 0.045, 0.03) * tt;
    float bag = p.y - (loOpen - 0.12 * tt - 0.03);
    skin += 0.22 * gauss(bag, 0.026) * tt;
    skin -= 0.20 * gauss(bag + 0.045, 0.03) * tt;
    skin += 0.12 * step(upper, p.y) * step(p.y, upOpen) * (1.0 - uOpen); // pálpebra descendo
    float rim = gauss(dUp, 0.034) + 0.8 * gauss(dLo, 0.028);   // borda negra e grossa
    skin = mix(skin, 0.0, clamp(rim, 0.0, 1.0) * (1.0 - inEye));
    float far = length(p * vec2(0.55, 1.0));
    skin *= smoothstep(2.3, 0.6, far) * (0.50 + 0.50 * smoothstep(0.9, 0.25, abs(dIn)));
    skinHue = clamp(0.45 + 0.55 * fbm(p * 3.0 - uSeed) - 0.80 * smoothstep(0.74, 0.98, pores) + 0.35 * gauss(dIn, 0.09), 0.0, 1.0);
  }

  float lum = mix(skin, eLum, inEye);
  float hue = mix(skinHue, eHue, inEye);
  hue = mix(hue, 1.0, uThreat * 0.22);

  /* ---------------- em volta do olho ---------------- */
  if (uAround > 0.5) {
    vec2 s = p / vec2(1.55, 0.62 * uLid);       // elipse do olho: r = 1 na borda
    float r = length(s);
    float rw = length(p);
    float ang = atan(s.y, s.x) / 6.2832 + 0.5;
    float amt = uAroundAmt;
    float aL = 0.0, aH = 1.0;
    float beat = 0.5 + 0.5 * sin(uTime * 2.0 - r * 4.0);
    if (uAround < 1.5) {
      // veias grossas + galhos finos, com uma pulsação que corre para fora
      float v = rays(ang, r, rw, 0.8, 6.0 + 10.0 * amt, uSeed + 5.0, 0.5 + 1.8 * amt, 0.05, 1.0);
      v = max(v, 0.7 * rays(ang, r, rw, 0.95, 15.0 + 14.0 * amt, uSeed + 9.0, 0.3 + 1.0 * amt, 0.028, 1.2));
      aL = v * (0.48 + 0.25 * beat + 0.3 * uThreat);
      aH = 1.0;
    } else if (uAround < 2.5) {
      // tentáculos segmentados que ondulam devagar
      float nt = floor(3.5 + 5.0 * amt);
      for (int i = 0; i < 8; i++) {
        float fi = float(i);
        if (fi >= nt) break;
        float hA = hash(vec2(fi, uSeed + 3.0)), hB = hash(vec2(fi + 11.0, uSeed));
        float len = (0.9 + 1.6 * amt) * (0.6 + 0.4 * hB);
        float k = (r - 0.85) / len;
        if (k < 0.0 || k > 1.0) continue;
        float ac = (fi + 0.5 + (hA - 0.5) * 0.5) / nt + (hB - 0.5) * 0.12 * k
                 + 0.035 * sin(uTime * (0.7 + 0.5 * hA) + fi * 1.9 - k * 4.0) * k;
        float da = ang - ac;
        da -= floor(da + 0.5);
        float w = (0.10 + 0.08 * hA) * pow(1.0 - k, 0.7) * smoothstep(0.0, 0.08, k);
        float core = 1.0 - abs(da) * 6.2832 * rw / max(w, 0.001);
        if (core > 0.0) {
          float seg = 0.5 + 0.5 * sin(k * len * 34.0 - uTime * 2.5 + fi * 2.0);
          float tl = (0.22 + 0.62 * sqrt(core) * (0.6 + 0.4 * seg)) * mix(1.0, 0.6, smoothstep(0.75, 1.0, k));
          if (tl > aL) { aL = tl; aH = 0.65 + 0.35 * core; }
        }
      }
    } else if (uAround < 3.5) {
      // rachaduras que brilham por dentro, mais densas perto do olho
      float len = 0.35 + 1.2 * amt;
      float fall = clamp(1.0 - (r - 1.0) / len, 0.0, 1.0);
      float c1 = 1.0 - smoothstep(0.012, 0.045, isoDist(p * 2.2 + uSeed));
      float c2 = 1.0 - smoothstep(0.010, 0.035, isoDist(p * 5.0 + uSeed * 1.7 + 4.0));
      float gate = smoothstep(0.35, 0.6, fbm(p * 1.4 + uSeed + 2.0) + fall * 0.3);
      float cr = max(c1, 0.7 * c2 * gate) * smoothstep(0.0, 0.25, fall) * step(0.85, r);
      aL = cr * (0.50 + 0.30 * beat + 0.3 * uThreat);
      aH = 0.9;
    } else {
      // chamas subindo em volta do olho
      float len = 0.4 + 1.2 * amt;
      float fall = clamp(1.0 - (r - 1.0) / (len * (0.7 + 0.6 * smoothstep(-0.5, 1.0, s.y))), 0.0, 1.0);
      float fl = fbm(vec2(p.x * 2.2, p.y * 1.6 - uTime * 0.9) + uSeed);
      float fv = smoothstep(0.35, 0.85, fl * 0.9 + fall * 0.6 - 0.25) * fall * step(0.85, r);
      aL = fv * 0.8;
      aH = 0.55 + 0.45 * fv;
    }
    float outside = 1.0 - inEye;
    hue = mix(hue, aH, outside * smoothstep(0.0, 0.2, aL) * step(lum, aL));
    lum = mix(lum, max(lum, aL), outside);
  }

  // vinheta em volta do olho (acompanha a posição dele)
  float vig = smoothstep(2.6, 1.1, length((sp - uOffset) * vec2(0.62, 1.0)));
  lum *= mix(1.0, vig, uVignette);

  gl_FragColor = vec4(clamp(lum, 0.0, 1.0), clamp(hue, 0.0, 1.0), 0.0, 1.0);
}
`,

    ascii: common + `
uniform sampler2D uData;
uniform sampler2D uAtlas;
uniform vec2  uGrid;     // colunas, linhas
uniform vec2  uCell;     // px por célula
uniform float uGlyphs;
uniform float uTime;
uniform float uGlitch;   // intensidade base (configuração)
uniform float uBurst;    // rajada momentânea
uniform float uScan;
uniform float uBright;   // multiplicador de brilho das cores
uniform float uContrast; // expoente aplicado à luminância
uniform float uFlicker;  // cintilação aleatória dos glifos
uniform float uOpacity;  // opacidade do olho sobre o fundo
uniform vec3  uBase;
uniform vec3  uAccent;
uniform vec3  uBg;

void main(){
  vec2 fc = gl_FragCoord.xy;
  vec2 cf = fc / uCell;
  vec2 cell = floor(cf);
  vec2 local = fract(cf);

  // glitch: faixas de linhas deslocadas horizontalmente
  float tq = floor(uTime * 14.0);
  float g = clamp(uGlitch * 0.30 + uBurst, 0.0, 1.0);
  float bandH = 1.0 + floor(hash(vec2(tq, 7.1)) * 6.0);
  float band = floor(cell.y / bandH);
  float on = step(1.0 - g * 0.20, hash(vec2(band, tq))) * step(0.001, g);
  float shift = on * floor((hash(vec2(band, tq + 3.7)) - 0.5) * 2.0 * (3.0 + 45.0 * g));
  vec2 c2 = vec2(cell.x + shift, cell.y);

  vec4 d = texture2D(uData, (c2 + 0.5) / uGrid);
  float lum = d.r;
  float hue = d.g;
  lum += (hash(cell + tq * 0.37) - 0.5) * uFlicker;

  lum = pow(clamp(lum, 0.0, 1.0), 0.85 * uContrast);
  float idx = floor(clamp(lum, 0.0, 0.999) * uGlyphs);
  if (on > 0.5 && hash(cell * 1.3 + tq) > 0.55) idx = floor(hash(cell + tq * 1.7) * uGlyphs);

  vec2 auv = vec2((idx + local.x) / uGlyphs, 1.0 - local.y);
  float a = texture2D(uAtlas, auv).r;

  vec3 col = mix(uBase, uAccent, hue) * (0.42 + 0.95 * lum);
  // faixas com glitch ganham as cores do tema: destaque e, às vezes, a cor base
  if (on > 0.5) {
    float pick = hash(vec2(band, tq + 9.0));
    vec3 gc = mix(uAccent, uBase, step(0.72, pick)) * (0.55 + 0.9 * lum);
    col = mix(col, gc, 0.7);
  }
  vec3 outc = uBg + min(col * uBright, vec3(1.0)) * a * uOpacity;

  float sl = 0.5 + 0.5 * sin(fc.y * 1.5708);
  outc *= 1.0 - uScan * 0.20 * sl;
  gl_FragColor = vec4(outc, 1.0);
}
`,
  };
})();
