import compression from 'compression';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import { createServer } from 'http';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { bussuAI } from './src/server/ai.ts';
import { isAdminToken, requireAuth, type AuthenticatedRequest } from './src/server/auth.ts';
import { attachWebSocketHub } from './src/server/ws.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT_DIR = process.cwd();
const UPLOAD_DIR = path.resolve(ROOT_DIR, 'uploads');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'audio/webm': '.weba',
  'audio/ogg': '.ogg',
  'audio/mp4': '.m4a',
  'audio/mpeg': '.mp3',
  'audio/wav': '.wav',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_EXT[file.mimetype];
    if (!ext) {
      cb(new Error('Unsupported media format'), '');
      return;
    }
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_EXT[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Allowed formats: JPG, PNG, WEBP, GIF, MP4, WEBM, MOV'));
    }
  },
});

async function bootstrap() {
  const app = express();
  app.disable('x-powered-by');
  // Compress API JSON, HTML, JS, CSS payloads to save mobile bandwidth
  app.use(compression({ threshold: 512 }));
  app.use(express.json({ limit: '2mb' }));

  // Safe health check
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'BussuDjuntu API',
      aiModel: bussuAI.getModelName(),
      timestamp: Date.now(),
    });
  });

  // Safe confined media serving
  app.get('/uploads/:filename', (req, res) => {
    const rawName = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9\-]+\.[a-z0-9]+$/.test(rawName)) {
      res.status(400).json({ error: 'Invalid filename' });
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, rawName);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
    res.sendFile(resolved);
  });

  // Authenticated media upload
  app.post('/api/upload', requireAuth, (req: AuthenticatedRequest, res) => {
    upload.single('file')(req, res, (err: unknown) => {
      if (err) {
        const message = err instanceof Error ? err.message : 'Upload failed';
        res.status(400).json({ error: message });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No media file received' });
        return;
      }
      const mediaType = req.file.mimetype.startsWith('video/')
        ? 'video'
        : req.file.mimetype.startsWith('audio/')
          ? 'audio'
          : 'image';
      res.json({
        url: `/uploads/${req.file.filename}`,
        mimeType: req.file.mimetype,
        mediaType,
        size: req.file.size,
      });
    });
  });

  // BussuDjuntu AI modular endpoints (all server-side & authenticated)
  app.post('/api/ai/draft', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const topic = String(req.body?.topic || '').trim().slice(0, 1200);
      const tone = String(req.body?.tone || 'autêntico').trim().slice(0, 80);
      const language = String(req.body?.language || 'pt').trim().slice(0, 8);
      if (!topic) {
        res.status(400).json({ error: 'Topic or draft text is required' });
        return;
      }
      const result = await bussuAI.draftPost(topic, tone, language);
      res.json(result);
    } catch (error) {
      console.error('AI draft error:', error);
      const message = error instanceof Error ? error.message : 'Failed to generate draft';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/translate', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const text = String(req.body?.text || '').trim().slice(0, 2000);
      const targetLanguage = String(req.body?.targetLanguage || 'pt').trim().slice(0, 8);
      if (!text) {
        res.status(400).json({ error: 'Text is required for translation' });
        return;
      }
      const result = await bussuAI.translateText(text, targetLanguage);
      res.json(result);
    } catch (error) {
      console.error('AI translate error:', error);
      const message = error instanceof Error ? error.message : 'Failed to translate text';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/summarize', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const text = String(req.body?.text || '').trim().slice(0, 4000);
      const language = String(req.body?.language || 'pt').trim().slice(0, 8);
      if (!text) {
        res.status(400).json({ error: 'Text is required for summary' });
        return;
      }
      const result = await bussuAI.summarizeContent(text, language);
      res.json(result);
    } catch (error) {
      console.error('AI summarize error:', error);
      const message = error instanceof Error ? error.message : 'Failed to summarize content';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/moderate', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const text = String(req.body?.text || '').trim().slice(0, 2500);
      const language = String(req.body?.language || 'pt').trim().slice(0, 8);
      if (!text) {
        res.status(400).json({ error: 'Text is required for moderation' });
        return;
      }
      const result = await bussuAI.moderateContent(text, language);
      res.json(result);
    } catch (error) {
      console.error('AI moderate error:', error);
      const message = error instanceof Error ? error.message : 'Failed to analyze content';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/search', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const queryText = String(req.body?.query || '').trim().slice(0, 200);
      const language = String(req.body?.language || 'pt').trim().slice(0, 8);
      const candidates = Array.isArray(req.body?.candidates)
        ? req.body.candidates
            .filter((c: unknown): c is { id: string; text: string; kind: string } =>
              Boolean(c && typeof c === 'object' && 'id' in c && 'text' in c),
            )
            .slice(0, 40)
            .map((c: { id: string; text: string; kind?: string }) => ({
              id: String(c.id).slice(0, 128),
              text: String(c.text).slice(0, 300),
              kind: String(c.kind || 'post').slice(0, 32),
            }))
        : [];
      if (!queryText) {
        res.status(400).json({ error: 'Search query is required' });
        return;
      }
      const result = await bussuAI.semanticSearch(queryText, candidates, language);
      res.json(result);
    } catch (error) {
      console.error('AI semantic search error:', error);
      const message = error instanceof Error ? error.message : 'Failed to run semantic search';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/admin', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      if (!isAdminToken(req.user)) {
        res.status(403).json({ error: 'Admin privileges required' });
        return;
      }
      const question = String(req.body?.question || '').trim().slice(0, 600);
      const language = String(req.body?.language || 'pt').trim().slice(0, 8);
      const metrics =
        req.body?.metrics && typeof req.body.metrics === 'object'
          ? (req.body.metrics as Record<string, unknown>)
          : {};
      if (!question) {
        res.status(400).json({ error: 'Question is required' });
        return;
      }
      const result = await bussuAI.adminAssistant(metrics, question, language);
      res.json(result);
    } catch (error) {
      console.error('AI admin error:', error);
      const message = error instanceof Error ? error.message : 'Failed to run admin assistant';
      res.status(502).json({ error: message });
    }
  });

  // Cross-platform REST metadata endpoint for Android/iOS/Windows/Linux clients
  app.get('/api/platform/info', (_req, res) => {
    res.json({
      name: 'BussuDjuntu',
      ecosystem: 'Bussu',
      version: '1.1.0',
      languages: ['pt', 'fr', 'en', 'gcr'],
      bandwidthOptimization: ['gzip-compression', 'immutable-media-cache', 'client-image-compression', 'lazy-media'],
      endpoints: {
        health: '/api/health',
        upload: '/api/upload',
        websocket: '/ws',
        ai: ['/api/ai/draft', '/api/ai/translate', '/api/ai/summarize', '/api/ai/moderate', '/api/ai/search', '/api/ai/admin'],
      },
    });
  });

  const server = createServer(app);
  attachWebSocketHub(server);

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, HOST, () => {
    console.log(`BussuDjuntu server running at http://${HOST}:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start BussuDjuntu server:', err);
  process.exit(1);
});
