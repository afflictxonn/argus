/* Argus — "cérebro" do olho: olhar, sacadas, pupila, piscadas, humor.
 *
 * Comportamentos:
 *  - segue o cursor com movimentos rápidos (sacadas) + micro-sacadas na fixação
 *  - pupila respira (hippus), contrai rápido / dilata devagar, reage a cliques,
 *    a movimentos bruscos (ameaça), ao cursor "iluminando" a pupila e ao áudio
 *  - pupila vira fenda quando ameaçado (modo auto)
 *  - parado por muito tempo: vagueia, fica sonolento; ao voltar: sobressalto
 */
(function () {
  'use strict';
  const V = window.Argus;
  const { clamp, damp, rand } = V;

  class Brain {
    constructor() {
      const now = performance.now() / 1000;
      this.gx = 0; this.gy = 0;          // olhar atual (yaw, pitch)
      this.mx = 0; this.my = 0;          // micro-sacada
      this.wx = 0; this.wy = 0;          // alvo ao vaguear
      this.nextMicro = 0; this.nextWander = 0;
      this.pupil = 0.85;                 // começa dilatado (acordando no escuro)
      this.openBase = 0;                 // começa fechado
      this.open = 0;
      this.slit = 0;
      this.threat = 0;
      this.burst = 0.9;
      this.kick = 0;
      this.mood = 0; this.nextMood = now + 4;
      this.blinkT = -1; this.nextBlink = now + 3.5; this.double = false;
      this.drowsy = 0; this.startle = 0;
      this.audio = 0;
      this.mouse = { x: innerWidth / 2, y: innerHeight / 2, has: false, last: now, speed: 0 };
    }

    pointer(x, y) {
      const now = performance.now() / 1000;
      const m = this.mouse;
      if (m.has) {
        const dt = Math.max(0.008, now - m.last);
        m.speed = Math.max(m.speed * 0.7, Math.hypot(x - m.x, y - m.y) / dt);
        if (now - m.last > 15) this.wake();
      }
      m.x = x; m.y = y; m.has = true; m.last = now;
    }

    wake() {
      this.startle = 1;
      this.burst = Math.max(this.burst, 0.7);
      this.threat = Math.min(1, this.threat + 0.5);
      this.kick = -0.3;
    }

    click() {
      this.kick = -0.42;
      this.burst = Math.max(this.burst, 0.85);
      this.threat = Math.min(1, this.threat + 0.35);
      if (Math.random() < 0.5) this.nextBlink = 0;
    }

    glitch(amount = 1) { this.burst = Math.max(this.burst, amount); }

    setAudio(level) { this.audioTarget = clamp(level, 0, 1); }

    /** g = { cx, cy, unit } em px CSS; unit = px por unidade do olho */
    update(dt, now, cfg, g) {
      const m = this.mouse;
      const idle = now - m.last;
      m.speed *= Math.exp(-5 * dt);

      /* ---------- alvo do olhar ---------- */
      let tx = 0, ty = 0, speed = 16;
      const wandering = cfg.follow === 'wander' || (cfg.follow === 'mouse' && (!m.has || idle > 6));
      if (cfg.follow === 'mouse' && !wandering) {
        const ex = (m.x - g.cx) / g.unit;
        const ey = -(m.y - g.cy) / g.unit;
        const D = 2.1; // profundidade imaginária do cursor
        tx = Math.atan2(ex, D) * (cfg.gazeRange || 1);
        ty = Math.atan2(ey, D * 1.15) * (cfg.gazeRange || 1);
      } else if (wandering) {
        if (now > this.nextWander) {
          const r = Math.random() < 0.3 ? 0.25 : 1;
          this.wx = rand(-0.5, 0.5) * r;
          this.wy = rand(-0.28, 0.28) * r;
          this.nextWander = now + rand(0.8, 3.4);
        }
        tx = this.wx; ty = this.wy; speed = 11;
      }
      if (now > this.nextMicro) {
        this.mx = rand(-0.022, 0.022);
        this.my = rand(-0.018, 0.018);
        this.nextMicro = now + rand(0.25, 1.4);
      }
      tx = clamp(tx + this.mx, -0.62, 0.62);
      ty = clamp(ty + this.my, -0.40, 0.40);
      speed *= cfg.gazeSpeed || 1;
      this.gx = damp(this.gx, tx, speed, dt);
      this.gy = damp(this.gy, ty, speed, dt);

      /* ---------- estados ---------- */
      const sleepy = cfg.follow !== 'stare' && cfg.sleepAfter > 0 && idle > cfg.sleepAfter ? 1 : 0;
      this.drowsy = damp(this.drowsy, sleepy, 0.35, dt);
      this.startle = damp(this.startle, 0, 1.4, dt);
      const speedThreat = clamp((m.speed - 1600) / 5000, 0, 1);
      this.threat = clamp(speedThreat > this.threat ? damp(this.threat, speedThreat, 4, dt) : this.threat * Math.exp(-0.45 * dt), 0, 1);
      this.audio = damp(this.audio, this.audioTarget || 0, 8, dt);

      /* ---------- pupila ---------- */
      if (now > this.nextMood) {
        this.mood = rand(-0.12, 0.18);
        this.nextMood = now + rand(5, 14);
      }
      let pt = 0.46 + 0.05 * Math.sin(now * 0.9) + 0.035 * Math.sin(now * 2.31 + 1.3) + this.mood;
      pt -= this.threat * 0.32;
      pt += this.drowsy * 0.25;
      pt += cfg.pupilSize || 0;
      pt -= this.startle * 0.15;
      if (cfg.audioReactive) pt += this.audio * 0.25;
      if (m.has && cfg.follow === 'mouse') {
        // reflexo à "luz": cursor sobre a pupila contrai
        const icx = g.cx + Math.cos(this.gy) * Math.sin(this.gx) * 1.65 * g.unit;
        const icy = g.cy - Math.sin(this.gy) * 1.65 * g.unit;
        const dn = Math.hypot(m.x - icx, m.y - icy) / g.unit;
        pt -= 0.24 * Math.exp(-(dn * dn) / 0.05);
      }
      this.kick = damp(this.kick, 0, 2.2, dt);
      pt = clamp(pt + this.kick, 0.02, 1);
      this.pupil = damp(this.pupil, pt, pt < this.pupil ? 7 : 1.6, dt); // contrai rápido, dilata devagar

      /* ---------- fenda ---------- */
      const st = cfg.pupilShape === 'slit' ? 1 : cfg.pupilShape === 'round' ? 0
        : (this.threat > 0.3 || this.startle > 0.45 ? 1 : 0);
      this.slit = damp(this.slit, st, 5, dt);

      /* ---------- piscadas ---------- */
      const rate = Math.max(0, cfg.blinkRate);
      let lid = 1;
      if (rate > 0 && this.blinkT < 0 && now >= this.nextBlink) this.blinkT = now;
      if (this.blinkT >= 0) {
        const b = now - this.blinkT;
        const C = 0.075, Hh = 0.05, O = 0.17;
        if (b < C) lid = 1 - b / C;
        else if (b < C + Hh) lid = 0;
        else if (b < C + Hh + O) { const k = (b - C - Hh) / O; lid = 1 - (1 - k) * (1 - k); }
        else {
          this.blinkT = -1;
          if (!this.double && Math.random() < 0.18) { this.double = true; this.nextBlink = now + 0.12; }
          else {
            this.double = false;
            this.nextBlink = now + (rand(2.2, 7.5) / Math.max(0.05, rate)) * (1 + this.drowsy * 0.6);
          }
        }
      }
      const droop = this.drowsy * (0.42 + 0.12 * Math.sin(now * 0.7));
      const baseOpen = 1 - droop + this.startle * 0.14 + this.threat * 0.05;
      this.openBase = damp(this.openBase, baseOpen, this.openBase < 0.5 ? 1.6 : 3, dt);
      this.open = this.openBase * lid;

      this.burst = damp(this.burst, 0, 2.6, dt);

      return {
        gazeX: this.gx, gazeY: this.gy,
        pupil: this.pupil, open: this.open, slit: this.slit,
        threat: this.threat, burst: this.burst,
        offsetX: 0.012 * Math.sin(now * 0.27) + this.gx * 0.025,
        offsetY: 0.010 * Math.sin(now * 0.19 + 1.0) + this.gy * 0.02,
      };
    }
  }

  V.Brain = Brain;
})();
