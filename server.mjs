// Local static server helper (HTTP for localhost, HTTPS when cert.pem & key.pem are provided)
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8443);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function requestHandler(req, res) {
  const urlPath = (req.url || '/').split('?')[0];
  let relPath = urlPath === '/' ? '/index.html' : urlPath;
  try {
    relPath = decodeURIComponent(relPath);
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(__dirname, safePath);

  if (!fullPath.startsWith(__dirname) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Archivo no encontrado');
    return;
  }

  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' || fullPath.endsWith('sw.js') ? 'no-cache' : 'public, max-age=3600'
  });
  fs.createReadStream(fullPath).pipe(res);
}

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) ips.push(net.address);
    }
  }
  return ips;
}

const certPath = path.join(__dirname, 'cert.pem');
const keyPath = path.join(__dirname, 'key.pem');
const useHttps = fs.existsSync(certPath) && fs.existsSync(keyPath);

const server = useHttps
  ? https.createServer({ cert: fs.readFileSync(certPath), key: fs.readFileSync(keyPath) }, requestHandler)
  : http.createServer(requestHandler);

server.listen(PORT, '0.0.0.0', () => {
  const proto = useHttps ? 'https' : 'http';
  console.log(`Toyota Timing Assistant activo en: ${proto}://localhost:${PORT}`);
  const ips = getLanIps();
  if (ips.length) {
    ips.forEach((ip) => console.log(`  Red local: ${proto}://${ip}:${PORT}`));
  }
  if (!useHttps) {
    console.log('\nNota: Para usar la cámara desde iPhone/Android en red local, Safari y Chrome exigen HTTPS.');
    console.log('Coloca cert.pem y key.pem en esta carpeta (p. ej. con mkcert) o publica la carpeta en un host HTTPS (GitHub Pages, Netlify, Cloudflare Pages).');
  }
});
