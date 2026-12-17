import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const DATA_DIR = path.resolve(__dirname, 'data');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const WORKSPACE_FILE = path.join(DATA_DIR, 'workspace.json');
const BACKUP_FILE = path.join(DATA_DIR, 'workspace.backup.json');
const THESIS_PDF_FILE = path.join(DATA_DIR, 'thesis-draft.pdf');
const THESIS_PDF_META_FILE = path.join(DATA_DIR, 'thesis-draft.meta.json');

function ensureDataDirs() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(BACKUPS_DIR)) {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  }
}

function readRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function readRawBuffer(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function workspacePersistencePlugin(): Plugin {
  return {
    name: 'folio-workspace-persistence',
    configureServer(server) {
      server.middlewares.use('/api/workspace', async (req, res, next) => {
        try {
          if (req.method === 'GET') {
            if (!fs.existsSync(WORKSPACE_FILE)) {
              sendJson(res, 200, { exists: false, data: null });
              return;
            }
            const raw = fs.readFileSync(WORKSPACE_FILE, 'utf-8');
            const parsed = JSON.parse(raw);
            sendJson(res, 200, { exists: true, data: parsed });
            return;
          }

          if (req.method === 'POST') {
            const rawBody = await readRequestBody(req);
            const parsed = JSON.parse(rawBody);

            if (
              !parsed ||
              typeof parsed !== 'object' ||
              !Array.isArray(parsed.folders) ||
              !Array.isArray(parsed.items)
            ) {
              sendJson(res, 400, { ok: false, error: 'Invalid workspace payload' });
              return;
            }

            ensureDataDirs();

            // Keep a rolling backup of the previous valid file before overwriting
            if (fs.existsSync(WORKSPACE_FILE)) {
              try {
                fs.copyFileSync(WORKSPACE_FILE, BACKUP_FILE);
                const today = new Date().toISOString().slice(0, 10);
                const dailyBackup = path.join(BACKUPS_DIR, `workspace-${today}.json`);
                if (!fs.existsSync(dailyBackup)) {
                  fs.copyFileSync(WORKSPACE_FILE, dailyBackup);
                }
              } catch {
                // Non-fatal backup error
              }
            }

            // Atomic write: write to temp file, then rename
            const tmpFile = `${WORKSPACE_FILE}.tmp`;
            fs.writeFileSync(tmpFile, JSON.stringify(parsed, null, 2), 'utf-8');
            fs.renameSync(tmpFile, WORKSPACE_FILE);

            sendJson(res, 200, { ok: true, savedAt: new Date().toISOString() });
            return;
          }

          next();
        } catch (err) {
          sendJson(res, 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Persistence error',
          });
        }
      });

      // Persistent PDF storage for Current Thesis Draft (data/thesis-draft.pdf)
      server.middlewares.use('/api/thesis-pdf', async (req, res, next) => {
        try {
          const urlPath = req.url || '';
          if (req.method === 'GET' && urlPath.startsWith('/meta')) {
            if (!fs.existsSync(THESIS_PDF_FILE)) {
              sendJson(res, 200, { exists: false, meta: null });
              return;
            }
            const stat = fs.statSync(THESIS_PDF_FILE);
            let meta = {
              fileName: 'thesis-draft.pdf',
              sizeBytes: stat.size,
              uploadedAt: stat.mtime.toISOString(),
            };
            if (fs.existsSync(THESIS_PDF_META_FILE)) {
              try {
                meta = { ...meta, ...JSON.parse(fs.readFileSync(THESIS_PDF_META_FILE, 'utf-8')) };
              } catch {
                // ignore
              }
            }
            sendJson(res, 200, { exists: true, meta });
            return;
          }

          if (req.method === 'GET') {
            if (!fs.existsSync(THESIS_PDF_FILE)) {
              res.statusCode = 404;
              res.end('No thesis PDF uploaded yet.');
              return;
            }
            const stat = fs.statSync(THESIS_PDF_FILE);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Length', stat.size);
            res.setHeader('Content-Disposition', 'inline; filename="thesis-draft.pdf"');
            res.setHeader('Cache-Control', 'no-store');
            fs.createReadStream(THESIS_PDF_FILE).pipe(res);
            return;
          }

          if (req.method === 'POST') {
            const buffer = await readRawBuffer(req);
            if (!buffer || buffer.length === 0) {
              sendJson(res, 400, { ok: false, error: 'Empty PDF payload' });
              return;
            }
            ensureDataDirs();
            const rawHeaderName = req.headers['x-file-name'];
            const fileName =
              typeof rawHeaderName === 'string' && rawHeaderName.trim()
                ? decodeURIComponent(rawHeaderName.trim())
                : 'thesis-draft.pdf';

            const tmpPdf = `${THESIS_PDF_FILE}.tmp`;
            fs.writeFileSync(tmpPdf, buffer);
            fs.renameSync(tmpPdf, THESIS_PDF_FILE);

            const meta = {
              fileName,
              sizeBytes: buffer.length,
              uploadedAt: new Date().toISOString(),
            };
            fs.writeFileSync(THESIS_PDF_META_FILE, JSON.stringify(meta, null, 2), 'utf-8');
            sendJson(res, 200, { ok: true, meta });
            return;
          }

          if (req.method === 'DELETE') {
            if (fs.existsSync(THESIS_PDF_FILE)) fs.unlinkSync(THESIS_PDF_FILE);
            if (fs.existsSync(THESIS_PDF_META_FILE)) fs.unlinkSync(THESIS_PDF_META_FILE);
            sendJson(res, 200, { ok: true });
            return;
          }

          next();
        } catch (err) {
          sendJson(res, 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'PDF storage error',
          });
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), workspacePersistencePlugin()],
  server: {
    port: 5173,
    strictPort: false,
    watch: {
      ignored: ['**/data/**'],
    },
  },
});
