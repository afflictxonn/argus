/* Vigil — shaders GLSL (WebGL1)
 *
 * Passo 1 (eye): roda numa textura de cols×rows (1 texel = 1 célula de caractere).
 *   Calcula, para o centro de cada célula, um olho 3D esférico (esclera, veias,
 *   íris fibrosa, pupila redonda/fenda, pálpebras, cílios, pele) e grava:
 *     R = luminância (escolhe o glifo)   G = "sangue" (mistura base→accent)
 * Passo 2 (ascii): tela cheia. Para cada pixel descobre a célula, lê o texel do
 *   passo 1, escolhe o glifo no atlas e pinta — com glitch, scanlines e cintilação.
 */
(function () {
  'use strict';
  const V = window.Vigil;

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
uniform float uOpen;     // abertura das pálpebras
uniform float uSlit;     // 0 redonda .. 1 fenda
uniform float uScale;
uniform float uVeins;
uniform float uThreat;
uniform vec2  uOffset;
uniform float uSeed;

const float PI = 3.14159265;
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

void main(){
  vec2 cell = floor(gl_FragCoord.xy);
  vec2 px = (cell + 0.5) * uCell;
  vec2 sp = (px - 0.5 * uScreen) / (0.5 * uScreen.y);
  vec2 p = (sp - uOffset) / uScale;

  /* ---------------- pálpebras (amêndoa) ---------------- */
  float W  = 1.55;
  float t  = p.x / W;
  float tt = clamp(1.0 - t * t, 0.0, 1.0);
  float upOpen = 0.66 * pow(tt, 0.70) * (1.0 + 0.10 * t) + uGaze.y * 0.16 * tt;
  float loOpen = -0.47 * pow(tt, 0.88) * (1.0 - 0.07 * t) + uGaze.y * 0.05 * tt;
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
  float irisA = 0.40;
  float theta = acos(clamp(nl.z, -1.0, 1.0));
  float ir = theta / irisA;                         // 0 centro .. 1 limbo
  vec2 q = nl.xy / sin(irisA);
  float phi = atan(nl.y, nl.x);
  float front = step(0.0, nl.z);

  // pupila: redonda -> fenda vertical
  float pr = mix(0.18, 0.80, clamp(uPupil, 0.0, 1.0));
  vec2 ps = pr * vec2(mix(1.0, 0.17, uSlit), mix(1.0, 1.22, uSlit));
  float dp = length(q / ps);
  float pEdge = pr * mix(1.0, 0.45, uSlit);
  float rr = clamp((ir - pEdge) / max(0.05, 1.0 - pEdge), 0.0, 1.0);

  // íris: fibras radiais, criptas, colarete, limbo escuro
  vec2 cs = vec2(cos(phi), sin(phi));
  float fib  = 0.5 + 0.5 * sin(phi * 72.0 + fbm(cs * 3.0 + rr * 2.6 + uSeed) * 10.0);
  float fib2 = 0.5 + 0.5 * sin(phi * 23.0 + fbm(cs * 5.0 - rr * 3.1 + uSeed * 0.5) * 7.0);
  float crypt = smoothstep(0.56, 0.78, fbm(q * 7.0 + uSeed * 3.0));
  float collar = gauss(rr - 0.30, 0.07);
  float limbus = smoothstep(0.74, 1.0, rr);
  float irisLum = 0.34 + 0.62 * fib * (0.45 + 0.55 * fib2) + 0.30 * collar - 0.30 * crypt;
  irisLum *= 1.0 - 0.80 * limbus;
  irisLum *= smoothstep(0.95, 1.30, dp);            // anel escuro na borda da pupila
  float streak = smoothstep(0.55, 0.85, fib2) * (0.6 + 0.4 * fib);
  float irisHue = clamp(0.18 + 0.85 * streak + 0.25 * collar + 0.55 * limbus + uThreat * 0.35, 0.0, 1.0);

  // esclera: sombreamento esférico + veias (isolinhas de ruído deformado)
  // que acompanham a rotação do olho
  vec3 L = normalize(vec3(-0.45, 0.55, 0.9));
  float sclLum = 0.92 * (0.58 + 0.42 * max(dot(n, L), 0.0));
  float veinMask = smoothstep(1.05, 2.3, ir);
  vec2 vp = nl.xy * 2.6 + vec2(uSeed, 1.7);
  vp += (vec2(fbm(vp * 1.7), fbm(vp * 1.7 + 5.2)) - 0.5) * 0.9;
  float l1 = 1.0 - smoothstep(0.035, 0.08, isoDist(vp));
  vec2 vp2 = nl.xy * 6.0 + vec2(11.0, uSeed);
  vp2 += (vec2(fbm(vp2), fbm(vp2 + 3.1)) - 0.5) * 1.2;
  float l2 = 1.0 - smoothstep(0.05, 0.12, isoDist(vp2));
  float veins = l1 + 0.7 * l2 * smoothstep(1.4, 2.6, ir);
  float vv = clamp(veins * veinMask * (uVeins * 1.25 + uThreat * 0.9), 0.0, 1.0);
  float sclHue = clamp(vv * 1.5 + smoothstep(1.9, 3.6, ir) * 0.25 * (uVeins + uThreat), 0.0, 1.0);
  sclLum = mix(sclLum, sclLum * 0.85, vv);
  sclLum *= 0.86 + 0.14 * noise(nl.xy * 22.0);

  float irisMask  = (1.0 - smoothstep(0.96, 1.04, ir)) * front;
  float pupilMask = (1.0 - smoothstep(0.90, 1.0, dp)) * irisMask;
  float eLum = mix(sclLum, irisLum, irisMask);
  float eHue = mix(sclHue, irisHue, irisMask);
  eLum = mix(eLum, 0.012, pupilMask);
  eHue = mix(eHue, 0.0, pupilMask);
  eLum *= 1.0 - 0.40 * gauss(ir - 1.06, 0.09) * front;   // sombra do limbo

  // brilho na córnea
  vec3 g = rotY(rotX(vec3(0.0, 0.0, 1.0), -uGaze.y), uGaze.x);
  vec2 ic = g.xy * R;
  vec2 h1 = p - (ic + vec2(-0.11, 0.13));
  vec2 h2 = p - (ic + vec2(0.14, -0.10));
  float spec = exp(-dot(h1, h1) / 0.0011) + 0.55 * exp(-dot(h2, h2) / 0.00028);
  eLum = max(eLum, spec);
  eHue *= 1.0 - clamp(spec, 0.0, 1.0);

  // oclusão das pálpebras, linha d'água e carúncula
  float ao = smoothstep(0.0, 0.17, dUp) * (0.62 + 0.38 * smoothstep(0.0, 0.07, dLo));
  eLum *= 0.22 + 0.78 * ao;
  eLum += 0.30 * gauss(dLo, 0.012) * smoothstep(0.95, 0.55, abs(t));
  float car = smoothstep(-0.76, -0.95, t);
  eHue = mix(eHue, 0.92, car * 0.85);
  eLum = mix(eLum, 0.40 + 0.25 * noise(p * 30.0), car * 0.9);

  /* ---------------- pele, dobras, cílios ---------------- */
  float wr = fbm(p * vec2(2.6, 8.0) + uSeed);
  float pores = noise(p * 52.0 + uSeed);
  float skin = 0.04 + 0.42 * smoothstep(0.35, 0.8, wr) + 0.30 * smoothstep(0.66, 0.97, pores);
  float crease = p.y - (upOpen + 0.15 * tt + 0.03);
  skin += 0.32 * gauss(crease, 0.022) * tt;
  skin -= 0.22 * gauss(crease + 0.04, 0.03) * tt;
  float crease2 = p.y - (upOpen + 0.32 * tt + 0.06);
  skin += 0.14 * gauss(crease2, 0.02) * tt;
  float bag = p.y - (loOpen - 0.13 * tt - 0.03);
  skin += 0.20 * gauss(bag, 0.025) * tt;
  skin -= 0.16 * gauss(bag + 0.04, 0.03) * tt;

  // pálpebra superior descendo durante a piscada: pele mais lisa e clara
  float lidCover = step(upper, p.y) * step(p.y, upOpen) * (1.0 - uOpen);
  skin += 0.12 * lidCover;

  // cílios superiores (fios escuros, inclinados para fora)
  float hU = p.y - upper;
  float lashLen = 0.17 * smoothstep(1.0, 0.5, abs(t)) * (0.6 + 0.4 * tt);
  float lashZone = step(0.0, hU) * (1.0 - smoothstep(0.0, lashLen + 0.0001, hU));
  float strand = sin(p.x * 90.0 - hU * (t * 70.0) + noise(vec2(p.x * 25.0, 0.0)) * 5.0);
  float lashes = lashZone * smoothstep(0.35, 0.85, strand);
  // cílios inferiores (curtos)
  float hL = lower - p.y;
  float lashZoneL = step(0.0, hL) * (1.0 - smoothstep(0.0, 0.06 * tt, hL)) * smoothstep(0.95, 0.5, abs(t));
  float lashesL = lashZoneL * smoothstep(0.55, 0.9, sin(p.x * 120.0 + hL * t * 60.0));
  skin *= 1.0 - 0.92 * clamp(lashes + lashesL * 0.7, 0.0, 1.0);

  // borda das pálpebras
  float rim = gauss(dUp, 0.014) + 0.7 * gauss(dLo, 0.012);
  skin = mix(skin, 0.05, clamp(rim, 0.0, 1.0) * (1.0 - inEye));

  float far = length(p * vec2(0.60, 1.10));
  skin *= smoothstep(1.95, 0.55, far) * (0.55 + 0.45 * smoothstep(0.9, 0.3, abs(dIn)));
  float skinHue = clamp(0.62 + 0.40 * fbm(p * 3.0 - uSeed) - 0.85 * smoothstep(0.72, 0.98, pores) + 0.3 * gauss(dIn, 0.08), 0.0, 1.0);

  float lum = mix(skin, eLum, inEye);
  float hue = mix(skinHue, eHue, inEye);
  hue = mix(hue, 1.0, uThreat * 0.22);

  // vinheta geral da tela
  lum *= smoothstep(2.6, 1.1, length(sp * vec2(0.62, 1.0)));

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
  lum += (hash(cell + tq * 0.37) - 0.5) * 0.035;   // cintilação sutil

  lum = pow(clamp(lum, 0.0, 1.0), 0.85);
  float idx = floor(clamp(lum, 0.0, 0.999) * uGlyphs);
  if (on > 0.5 && hash(cell * 1.3 + tq) > 0.55) idx = floor(hash(cell + tq * 1.7) * uGlyphs);

  vec2 auv = vec2((idx + local.x) / uGlyphs, 1.0 - local.y);
  float a = texture2D(uAtlas, auv).r;

  vec3 col = mix(uBase, uAccent, hue) * (0.42 + 0.95 * lum);
  if (on > 0.5) col = mix(col, vec3(col.r * 1.25, col.g * 0.25, col.b * 0.35 + 0.15 * hash(vec2(band, tq + 9.0))), 0.6);
  vec3 outc = uBg + min(col, vec3(1.0)) * a;

  float sl = 0.5 + 0.5 * sin(fc.y * 1.5708);
  outc *= 1.0 - uScan * 0.20 * sl;
  gl_FragColor = vec4(outc, 1.0);
}
`,
  };
})();
