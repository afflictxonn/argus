/* Argus — renderizador WebGL de duas passadas (olho -> ASCII) */
(function () {
  'use strict';
  const V = window.Argus;

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw new Error('Falha ao compilar shader: ' + log);
    }
    return s;
  }

  function program(gl, vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Falha ao linkar: ' + gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      u[info.name] = gl.getUniformLocation(p, info.name);
    }
    return { p, u };
  }

  const FONT = '"Cascadia Mono", "Cascadia Code", Consolas, "DejaVu Sans Mono", "Courier New", monospace';

  class EyeRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.lost = false;
      this._init();
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
      canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this._init(); V.emit('renderer:restored'); });
    }

    _init() {
      const gl = this.canvas.getContext('webgl', {
        antialias: false, alpha: false, depth: false, stencil: false,
        premultipliedAlpha: false, powerPreference: 'high-performance',
      });
      if (!gl) throw new Error('WebGL indisponível neste navegador');
      this.gl = gl;
      this.eyeProg = program(gl, V.shaders.vert, V.shaders.eye);
      this.asciiProg = program(gl, V.shaders.vert, V.shaders.ascii);
      this.quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.dataTex = this._tex();
      this.atlasTex = this._tex();
      this.fbo = gl.createFramebuffer();
      this.cols = this.rows = 0;
      this.atlasKey = '';
    }

    _tex() {
      const gl = this.gl;
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }

    /** Ajusta canvas, grade de células e atlas de glifos. */
    resize(cssW, cssH, dpr, cellSize, chars) {
      if (this.lost) return;
      const gl = this.gl;
      const W = Math.max(1, Math.floor(cssW * dpr));
      const H = Math.max(1, Math.floor(cssH * dpr));
      const ch = Math.max(5, Math.round(cellSize * dpr));
      const cw = Math.max(3, Math.round(ch * 0.6));
      if (this.canvas.width !== W || this.canvas.height !== H) {
        this.canvas.width = W;
        this.canvas.height = H;
      }
      Object.assign(this, { W, H, cw, ch });
      const cols = Math.ceil(W / cw);
      const rows = Math.ceil(H / ch);
      if (cols !== this.cols || rows !== this.rows) {
        gl.bindTexture(gl.TEXTURE_2D, this.dataTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.dataTex, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        this.cols = cols;
        this.rows = rows;
      }
      const key = cw + 'x' + ch + ':' + chars;
      if (key !== this.atlasKey) {
        this._buildAtlas(chars, cw, ch);
        this.atlasKey = key;
      }
    }

    _buildAtlas(chars, cw, ch) {
      const gl = this.gl;
      const glyphs = Array.from(chars);
      const c = document.createElement('canvas');
      c.width = glyphs.length * cw;
      c.height = ch;
      const x = c.getContext('2d');
      x.fillStyle = '#000';
      x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#fff';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = 'bold ' + Math.round(ch * 0.92) + 'px ' + FONT;
      glyphs.forEach((gph, i) => {
        x.save();
        x.beginPath();
        x.rect(i * cw, 0, cw, ch);
        x.clip();
        x.fillText(gph, i * cw + cw / 2, ch * 0.54);
        x.restore();
      });
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      this.glyphCount = glyphs.length;
    }

    render(s, theme, time) {
      if (this.lost || !this.cols) return;
      const gl = this.gl;
      const set1 = (P, n, a) => P.u[n] && gl.uniform1f(P.u[n], a);
      const set2 = (P, n, a, b) => P.u[n] && gl.uniform2f(P.u[n], a, b);
      const set3 = (P, n, v) => P.u[n] && gl.uniform3f(P.u[n], v[0], v[1], v[2]);

      // passo 1: olho -> textura de células
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      gl.viewport(0, 0, this.cols, this.rows);
      let P = this.eyeProg;
      gl.useProgram(P.p);
      set2(P, 'uScreen', this.W, this.H);
      set2(P, 'uCell', this.cw, this.ch);
      set1(P, 'uTime', time);
      set2(P, 'uGaze', s.gazeX, s.gazeY);
      set1(P, 'uPupil', s.pupil);
      set1(P, 'uOpen', s.open);
      set1(P, 'uSlit', s.slit);
      set1(P, 'uScale', s.scale);
      set1(P, 'uVeins', s.veins);
      set1(P, 'uThreat', s.threat);
      set2(P, 'uOffset', s.offsetX, s.offsetY);
      set1(P, 'uSeed', V.seed);
      set1(P, 'uStyle', s.style);
      set1(P, 'uIris', s.iris);
      set1(P, 'uLid', s.lid);
      set1(P, 'uVignette', s.vignette);
      set1(P, 'uAround', s.around || 0);
      set1(P, 'uAroundAmt', s.aroundAmt || 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // passo 2: células -> glifos na tela
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.W, this.H);
      P = this.asciiProg;
      gl.useProgram(P.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.dataTex);
      if (P.u.uData) gl.uniform1i(P.u.uData, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
      if (P.u.uAtlas) gl.uniform1i(P.u.uAtlas, 1);
      set2(P, 'uGrid', this.cols, this.rows);
      set2(P, 'uCell', this.cw, this.ch);
      set1(P, 'uGlyphs', this.glyphCount);
      set1(P, 'uTime', time);
      set1(P, 'uGlitch', s.glitch);
      set1(P, 'uBurst', s.burst);
      set1(P, 'uScan', s.scanlines ? 1 : 0);
      set1(P, 'uBright', s.bright);
      set1(P, 'uContrast', s.contrast);
      set1(P, 'uFlicker', s.flicker);
      set1(P, 'uOpacity', s.opacity);
      set3(P, 'uBase', theme.base);
      set3(P, 'uAccent', theme.accent);
      set3(P, 'uBg', theme.bg);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.activeTexture(gl.TEXTURE0);
    }
  }

  V.EyeRenderer = EyeRenderer;
})();
