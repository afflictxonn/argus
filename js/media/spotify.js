/* Argus — integração com a Spotify Web API
 *
 * Usa Authorization Code + PKCE, feito para apps só de front-end:
 * não existe client secret nem backend. O usuário cria o próprio app em
 * https://developer.spotify.com/dashboard, cola o Client ID no painel e
 * registra o Redirect URI exibido (ex.: http://127.0.0.1:5173/).
 *
 * Tokens ficam apenas no localStorage deste navegador.
 */
(function () {
  'use strict';
  const V = window.Argus;
  const TOKEN_KEY = 'argus:spotify:token';
  const PKCE_KEY = 'argus:spotify:pkce';
  const SCOPES = 'user-read-currently-playing user-read-playback-state user-modify-playback-state';
  const API = 'https://api.spotify.com/v1';

  let token = null;
  try { token = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null'); } catch (e) { token = null; }
  let refreshing = null;
  let timer = 0;
  let backoffUntil = 0;
  let lastState = null;

  const clientId = () => (V.settings.media.spotifyClientId || '').trim();
  const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, '');
  const canLogin = () => /^https?:$/.test(location.protocol) && !!(window.crypto && crypto.subtle);

  const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  function randomString(n) {
    const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const a = new Uint8Array(n);
    crypto.getRandomValues(a);
    return Array.from(a, (b) => abc[b % abc.length]).join('');
  }

  async function login() {
    if (!clientId()) { V.toast('Informe o Client ID do seu app Spotify'); return; }
    if (!canLogin()) { V.toast('O login exige http://127.0.0.1 ou https (rode node server.js)'); return; }
    const verifier = randomString(64);
    const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    const state = randomString(16);
    localStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state, redirect: redirectUri() }));
    const p = new URLSearchParams({
      client_id: clientId(), response_type: 'code', redirect_uri: redirectUri(),
      code_challenge_method: 'S256', code_challenge: challenge, scope: SCOPES, state,
    });
    location.href = 'https://accounts.spotify.com/authorize?' + p;
  }

  function logout() {
    token = null;
    localStorage.removeItem(TOKEN_KEY);
    clearTimeout(timer);
    V.media.report('spotify', { track: null, playing: false });
    V.emit('spotify:status');
  }

  async function tokenRequest(params) {
    const r = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(params),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error_description || j.error || 'HTTP ' + r.status);
    return j;
  }

  function saveToken(j) {
    token = {
      access: j.access_token,
      refresh: j.refresh_token || (token && token.refresh),
      exp: Date.now() + (j.expires_in - 60) * 1000,
    };
    localStorage.setItem(TOKEN_KEY, JSON.stringify(token));
  }

  async function handleCallback() {
    const q = new URLSearchParams(location.search);
    if (!q.has('code') && !q.has('error')) return;
    history.replaceState(null, '', location.pathname + location.hash);
    if (q.get('error')) { V.toast('Spotify recusou: ' + q.get('error')); return; }
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(PKCE_KEY) || 'null'); } catch (e) {}
    localStorage.removeItem(PKCE_KEY);
    if (!saved || saved.state !== q.get('state')) { V.toast('Spotify: resposta de login inválida'); return; }
    try {
      saveToken(await tokenRequest({
        grant_type: 'authorization_code', code: q.get('code'), redirect_uri: saved.redirect,
        client_id: clientId(), code_verifier: saved.verifier,
      }));
      V.toast('Spotify conectado');
      V.emit('spotify:status');
    } catch (e) {
      V.toast('Falha no login do Spotify: ' + e.message, 5000);
    }
  }

  async function accessToken() {
    if (!token) return null;
    if (Date.now() < token.exp) return token.access;
    if (!refreshing) {
      refreshing = tokenRequest({ grant_type: 'refresh_token', refresh_token: token.refresh, client_id: clientId() })
        .then(saveToken)
        .catch((e) => { console.warn('[argus] refresh spotify', e); logout(); V.toast('A sessão do Spotify expirou. Conecte de novo.'); })
        .finally(() => { refreshing = null; });
    }
    await refreshing;
    return token && token.access;
  }

  async function api(path, opts = {}, retry = true) {
    const at = await accessToken();
    if (!at) return null;
    const r = await fetch(API + path, { ...opts, headers: { Authorization: 'Bearer ' + at, ...(opts.headers || {}) } });
    if (r.status === 401 && retry && token) { token.exp = 0; return api(path, opts, false); }
    if (r.status === 429) backoffUntil = Date.now() + (parseInt(r.headers.get('Retry-After') || '5', 10) * 1000);
    return r;
  }

  function toTrack(it) {
    if (!it) return null;
    const imgs = (it.album && it.album.images) || it.images || (it.show && it.show.images) || [];
    return {
      id: it.id,
      title: it.name,
      artist: (it.artists || []).map((a) => a.name).join(', ') || (it.show && it.show.name) || '',
      album: it.album ? it.album.name : (it.show ? it.show.name : ''),
      art: imgs[0] ? imgs[0].url : '',
      duration: it.duration_ms,
      url: it.external_urls && it.external_urls.spotify,
    };
  }

  async function poll() {
    if (!token || Date.now() < backoffUntil) return;
    try {
      const r = await api('/me/player/currently-playing?additional_types=episode');
      if (!r) return;
      if (r.status === 204) { lastState = null; V.media.report('spotify', { track: null, playing: false }); return; }
      if (!r.ok) return;
      const j = await r.json();
      lastState = j;
      V.media.report('spotify', { track: toTrack(j.item), playing: j.is_playing, position: j.progress_ms });
    } catch (e) {
      console.warn('[argus] spotify poll', e);
    }
  }

  function schedule() {
    clearTimeout(timer);
    if (!token) return;
    let delay = document.hidden ? 15000 : (V.settings.media.pollMs || 3000);
    if (lastState && lastState.is_playing && lastState.item) {
      const left = lastState.item.duration_ms - (V.media.positionOf('spotify') || 0);
      if (left > 0 && left < delay) delay = left + 400; // pega a próxima faixa assim que trocar
    }
    timer = setTimeout(async () => { await poll(); schedule(); }, delay);
  }

  async function command(method, path) {
    const r = await api(path, { method });
    if (r && r.status === 403) V.toast('Controlar a reprodução exige Spotify Premium');
    else if (r && r.status === 404) V.toast('Nenhum dispositivo ativo no Spotify');
    setTimeout(() => { poll().then(schedule); }, 350);
  }

  V.media.controllers.spotify = {
    toggle: () => command('PUT', lastState && lastState.is_playing ? '/me/player/pause' : '/me/player/play'),
    next: () => command('POST', '/me/player/next'),
    prev: () => command('POST', '/me/player/previous'),
    seek: (ms) => command('PUT', '/me/player/seek?position_ms=' + Math.round(ms)),
  };

  V.spotify = {
    login, logout, redirectUri, canLogin,
    connected: () => !!token,
    refreshNow: () => poll().then(schedule),
  };

  document.addEventListener('visibilitychange', () => { if (!document.hidden) V.spotify.refreshNow(); });
  V.on('spotify:status', () => V.spotify.refreshNow());

  handleCallback().finally(() => { if (token) V.spotify.refreshNow(); });
})();
