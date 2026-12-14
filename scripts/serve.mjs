import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root = resolve(process.env.STATIC_DIRECTORY || 'dist');
const port = Number(process.env.PORT || 4173);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.json': 'application/json',
};
http
  .createServer(async (req, res) => {
    try {
      // Normalizar también las barras de Windows para aplicar el mismo límite en Linux.
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replaceAll(
        '\\',
        '/',
      );
      const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
      if (!file.startsWith(root + sep)) {
        res.writeHead(403).end();
        return;
      }
      const body = await readFile(file);
      res
        .writeHead(200, {
          'Content-Type': types[extname(file)] || 'application/octet-stream',
          'Cache-Control': 'no-store',
        })
        .end(body);
    } catch {
      res.writeHead(404).end('No encontrado');
    }
  })
  .on('error', (error) => {
    console.error(
      error.code === 'EADDRINUSE'
        ? `El puerto ${port} está ocupado. Abra http://127.0.0.1:${port} o use otro PORT.`
        : error.message,
    );
    process.exitCode = 1;
  })
  .listen(port, '127.0.0.1', () => console.log(`Local: http://127.0.0.1:${port}`));
