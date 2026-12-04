#!/usr/bin/env node
/*
 * Servidor estático mínimo, sem dependências.
 * Útil para rodar localmente e para o login do Spotify, que exige um
 * Redirect URI em http://127.0.0.1:<porta> (loopback) ou HTTPS.
 *
 *   node server.js            -> http://127.0.0.1:5173
 *   PORT=8080 node server.js  -> http://127.0.0.1:8080
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 5173;
const HOST = process.env.HOST || '127.0.0.1';
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

http
  .createServer((req, res) => {
    let p;
    try {
      p = decodeURIComponent(new URL(req.url, 'http://local').pathname);
    } catch (e) {
      res.writeHead(400).end('Bad request');
      return;
    }
    if (p.split('/').some((seg) => seg.startsWith('.'))) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    if (p.endsWith('/')) p += 'index.html';
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT + path.sep)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404 — nada aqui além da escuridão');
        return;
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(file).pipe(res);
    });
  })
  .listen(PORT, HOST, () => {
    console.log(`\n  Vigil observando em http://${HOST}:${PORT}\n`);
  });
