// Serveur statique minimal, sans dépendance, pour que le banc tourne partout.
// Raison d'être : `python3 -m http.server` n'existe pas sur Windows
// (le raccourci Microsoft Store s'appelle `python`), et `npx http-server`
// ajouterait une dépendance pour servir trois fichiers.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath : indispensable, `URL.pathname` renvoie un chemin encodé
// (les espaces deviennent %20) — et le serveur répond 404 partout.
const ROOT = fileURLToPath(new URL('../app/', import.meta.url));
const PORT = Number(process.argv[2] ?? 4321);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

createServer(async (req, res) => {
  const url = decodeURIComponent((req.url ?? '/').split('?')[0]);
  const rel = url === '/' ? 'index.html' : url.replace(/^\/+/, '');
  const file = normalize(join(ROOT, rel));

  // On ne sert jamais en dehors du dossier app/.
  if (!file.startsWith(normalize(ROOT))) {
    res.writeHead(403).end('forbidden');
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('not found');
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`banc d'entraînement : http://127.0.0.1:${PORT}`);
});
