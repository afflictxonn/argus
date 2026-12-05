/* Argus — shaders GLSL (WebGL1)
 *
 * Passo 1 (eye): roda numa textura de cols×rows (1 texel = 1 célula de caractere).
 *   Calcula, para o centro de cada célula, um olho 3D esférico e grava:
 *     R = luminância (escolhe o glifo)   G = "sangue" (mistura base→accent)
 *   Dois designs, escolhidos por uStyle:
 *     0 = Clássico: minimalista (íris lisa, um brilho, só o contorno das pálpebras)
 *     1 = Beast: íris enorme com estrias vermelhas, anel escuro no limbo, pupila
 *         dilatada e brilhante, esclera injetada e pele texturizada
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
  bool beast = uStyle > 0.5;

  /* ---------------- pálpebras (amêndoa) ---------------- */
  float W  = 1.55;
  float t  = p.x / W;
  float tt = clamp(1.0 - t * t, 0.0, 1.0);
  float hUp = (beast ? 0.70 : 0.62) * uLid;
  float hLo = (beast ? 0.50 : 0.46) * uLid;
  float upOpen = hUp * pow(tt, beast ? 0.62 : 0.75) + uGaze.y * 0.14 * tt;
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
  float irisA = (beast ? 0.47 : 0.40) * uIris;
  float ir = acos(clamp(nl.z, -1.0, 1.0)) / irisA; // 0 centro .. 1 limbo
  vec2 q = nl.xy / sin(irisA);
  float phi = atan(nl.y, nl.x);
  float front = step(0.0, nl.z);

  // pupila: redonda -> fenda vertical (a Beast vive dilatada)
  float pr = beast ? mix(0.34, 0.82, clamp(uPupil, 0.0, 1.0)) : mix(0.18, 0.80, clamp(uPupil, 0.0, 1.0));
  vec2 ps = pr * vec2(mix(1.0, 0.17, uSlit), mix(1.0, 1.22, uSlit));
  vec2 pq = q / ps;
  float dp = length(pq);
  float pEdge = pr * mix(1.0, 0.45, uSlit);
  float rr = clamp((ir - pEdge) / max(0.05, 1.0 - pEdge), 0.0, 1.0); // 0 borda da pupila .. 1 limbo

  vec3 L = normalize(vec3(-0.45, 0.55, 0.9));
  float irisLum, irisHue, sclLum, sclHue;

  if (!beast) {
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
  float pupilMask = (1.0 - smoothstep(0.92, 1.0, dp)) * irisMask;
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
  vec2 h1 = p - (ic + (beast ? vec2(-0.02, 0.03) : vec2(-0.12, 0.14)));
  float spec = exp(-dot(h1, h1) / (beast ? 0.0009 : 0.0016));
  if (beast) { vec2 h2 = p - (ic + vec2(0.06, -0.05)); spec += 0.45 * exp(-dot(h2, h2) / 0.00025); }
  eLum = max(eLum, spec);
  eHue *= 1.0 - clamp(spec, 0.0, 1.0);

  /* ---------------- pálpebras e pele ---------------- */
  float skin, skinHue;
  if (!beast) {
    eLum *= 0.30 + 0.70 * smoothstep(0.0, 0.15, dUp);
    // fora do olho o fundo fica vazio: só a linha das pálpebras e uma dobra sutil
    float ends = smoothstep(1.02, 0.85, abs(t));
    float rim = (gauss(dUp, 0.026) + 0.8 * gauss(dLo, 0.022)) * ends;
    float crease = gauss(p.y - (upOpen + 0.14 * tt + 0.04), 0.02) * tt * 0.35 * uOpen;
    skin = clamp(0.55 * rim + crease, 0.0, 0.6);
    skinHue = 0.35;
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
