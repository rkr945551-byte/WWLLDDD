import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');

const ALLOWED_MIME_MAP: Record<string, { ext: string; mediaType: 'image' | 'video' }> = {
  'image/jpeg': { ext: '.jpg', mediaType: 'image' },
  'image/jpg': { ext: '.jpg', mediaType: 'image' },
  'image/png': { ext: '.png', mediaType: 'image' },
  'image/webp': { ext: '.webp', mediaType: 'image' },
  'image/gif': { ext: '.gif', mediaType: 'image' },
  'video/mp4': { ext: '.mp4', mediaType: 'video' },
  'video/webm': { ext: '.webm', mediaType: 'video' },
  'video/quicktime': { ext: '.mov', mediaType: 'video' },
};

async function startServer() {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });

  const app = express();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1d' }));

  app.post(
    '/api/upload',
    express.raw({
      limit: '25mb',
      type: (req) => {
        const contentType = req.headers['content-type']?.split(';')[0]?.trim().toLowerCase() ?? '';
        return contentType in ALLOWED_MIME_MAP;
      },
    }),
    async (req, res) => {
      try {
        const contentType = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
        const meta = ALLOWED_MIME_MAP[contentType];
        if (!meta) {
          res.status(400).json({ error: 'Unsupported media type. Use JPEG, PNG, WebP, GIF, MP4, WebM, or MOV.' });
          return;
        }
        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({ error: 'Empty upload payload.' });
          return;
        }
        const filename = `${crypto.randomUUID()}${meta.ext}`;
        await fs.writeFile(path.join(UPLOAD_DIR, filename), req.body);
        res.status(201).json({
          url: `/uploads/${filename}`,
          mediaType: meta.mediaType,
          bytes: req.body.length,
        });
      } catch (err) {
        console.error('Upload error:', err);
        res.status(500).json({ error: 'Failed to store uploaded media.' });
      }
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WWLLDDD server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
