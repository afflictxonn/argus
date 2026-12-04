/* Vigil — letras via LRCLIB (https://lrclib.net), gratuito e sem chave.
 * Retorna { synced: [{ t, text }] | null, plain: string | null, instrumental: bool }
 */
(function () {
  'use strict';
  const V = window.Vigil;
  const API = 'https://lrclib.net/api';
  const LS_KEY = 'vigil:lyrics:cache';
  const MAX_CACHE = 60;
  const mem = new Map();

  let disk = {};
  try { disk = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch (e) { disk = {}; }
  const persist = V.debounce(() => {
    const keys = Object.keys(disk);
    if (keys.length > MAX_CACHE) {
      keys.sort((a, b) => disk[a].at - disk[b].at).slice(0, keys.length - MAX_CACHE).forEach((k) => delete disk[k]);
    }
    try { localStorage.setItem(LS_KEY, JSON.stringify(disk)); } catch (e) { disk = {}; }
  }, 1000);

  const firstArtist = (a) => String(a || '').split(/\s*(?:,|;|&| feat\.? | ft\.? | x )\s*/i)[0].trim();
  const cleanTitle = (s) => String(s || '')
    .replace(/\s*[([](?:feat\.?|ft\.?|with)[^)\]]*[)\]]/gi, '')
    .replace(/\s+-\s+(?:\d{4}\s+)?(?:remaster(?:ed)?|live|mono|stereo|radio edit|single version|demo|acoustic|bonus track)\b.*$/i, '')
    .replace(/\s*[([](?:\d{4}\s+)?remaster(?:ed)?[^)\]]*[)\]]/gi, '')
    .trim();

  function parseLrc(lrc) {
    const out = [];
    const tag = /\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g;
    String(lrc).split(/\r?\n/).forEach((line) => {
      const times = [];
      let m;
      tag.lastIndex = 0;
      while ((m = tag.exec(line))) times.push((parseInt(m[1], 10) * 60 + parseFloat(m[2].replace(':', '.'))) * 1000);
      if (!times.length) return;
      const text = line.replace(tag, '').trim();
      times.forEach((t) => out.push({ t, text: text || '♪' }));
    });
    return out.sort((a, b) => a.t - b.t);
  }

  function shape(j) {
    if (!j) return { synced: null, plain: null, instrumental: false };
    return {
      synced: j.syncedLyrics ? parseLrc(j.syncedLyrics) : null,
      plain: j.plainLyrics || null,
      instrumental: !!j.instrumental,
    };
  }

  async function fetchLrclib(t) {
    const artist = firstArtist(t.artist);
    const p = new URLSearchParams({ track_name: t.title, artist_name: artist });
    if (t.album) p.set('album_name', t.album);
    if (t.duration) p.set('duration', String(Math.round(t.duration / 1000)));
    try {
      const r = await fetch(API + '/get?' + p);
      if (r.ok) {
        const j = await r.json();
        if (j.syncedLyrics || j.plainLyrics || j.instrumental) return j;
      }
    } catch (e) { /* cai na busca */ }

    const sp = new URLSearchParams({ track_name: cleanTitle(t.title), artist_name: artist });
    const r = await fetch(API + '/search?' + sp);
    if (!r.ok) throw new Error('LRCLIB ' + r.status);
    const list = await r.json();
    if (!Array.isArray(list) || !list.length) return null;
    const d = t.duration ? t.duration / 1000 : null;
    const score = (x) => (x.syncedLyrics ? 0 : 1000) + (d && x.duration ? Math.abs(x.duration - d) : 500);
    list.sort((a, b) => score(a) - score(b));
    return list[0];
  }

  V.lyrics = {
    parseLrc,
    cleanTitle,
    async get(track) {
      if (!track || !track.title) return shape(null);
      const key = (firstArtist(track.artist) + '|' + cleanTitle(track.title)).toLowerCase();
      if (mem.has(key)) return mem.get(key);
      const hit = disk[key];
      const stale = hit && !hit.j && Date.now() - hit.at > 86400000; // "sem letra" expira em 1 dia
      if (hit && !stale) { const v = shape(hit.j); mem.set(key, v); return v; }
      const j = await fetchLrclib(track);
      const slim = j ? { syncedLyrics: j.syncedLyrics, plainLyrics: j.plainLyrics, instrumental: j.instrumental } : null;
      disk[key] = { at: Date.now(), j: slim };
      persist();
      const v = shape(slim);
      mem.set(key, v);
      return v;
    },
  };
})();
