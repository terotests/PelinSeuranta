#!/usr/bin/env node
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { fetchLiveFootball, normalize } = require('./lib/veikkaus');

const PORT = Number(process.env.PORT) || 3000;
const NO_OPEN = process.env.NO_OPEN === '1' || process.argv.includes('--no-open');
const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };

const [major] = process.versions.node.split('.').map(Number);
if (major < 18) {
  console.error(`Tarvitaan Node.js 18 tai uudempi (nyt ${process.versions.node}).`);
  process.exit(1);
}

// Pieni välimuisti, ettei useampi välilehti kuormita Veikkausta turhaan.
let cache = { at: 0, body: null };
const CACHE_MS = 5000;

async function liveHandler(res) {
  try {
    if (!cache.body || Date.now() - cache.at > CACHE_MS) {
      const matches = normalize(await fetchLiveFootball());
      cache = { at: Date.now(), body: JSON.stringify({ fetchedAt: new Date().toISOString(), matches }) };
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(cache.body);
  } catch (err) {
    console.error('Haku epäonnistui:', err.message);
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: err.message }));
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/live') return liveHandler(res);

  const file = path.join(PUBLIC, url.pathname === '/' ? 'index.html' : path.normalize(url.pathname));
  if (!file.startsWith(PUBLIC)) {
    res.writeHead(403);
    return res.end();
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end('Ei löydy');
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

function openBrowser(url) {
  const cmd =
    process.platform === 'win32' ? `start "" "${url}"` :
    process.platform === 'darwin' ? `open "${url}"` :
    `xdg-open "${url}"`;
  exec(cmd, (err) => err && console.log(`Avaa selaimessa: ${url}`));
}

function listen(port, triesLeft) {
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && triesLeft > 0) return listen(port + 1, triesLeft - 1);
    console.error(err.message);
    process.exit(1);
  });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://localhost:${port}`;
    console.log(`Veikkaus live-seuranta käynnissä: ${url}  (Ctrl+C lopettaa)`);
    if (!NO_OPEN) openBrowser(url);
  });
}

listen(PORT, 10);
