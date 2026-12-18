import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { getAllowedOrigins, PROJECT_ROOT } from './config.js';
import { adminRouter } from './routes/adminRoutes.js';
import { authRouter } from './routes/authRoutes.js';
import { examRouter } from './routes/examRoutes.js';
import { recruitmentRouter } from './routes/recruitmentRoutes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  const allowedOrigins = getAllowedOrigins();

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), display-capture=(self)');
    next();
  });

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.trim().replace(/\/+$/, '');
        if (allowedOrigins.has(normalized)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'korlance-assessment-portal-api',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api', adminRouter);
  app.use('/api', recruitmentRouter);
  app.use('/api', examRouter);

  // Serve built React frontend in production or when client bundle exists
  const distDir = path.join(PROJECT_ROOT, 'dist');
  const distIndex = path.join(distDir, 'index.html');
  if (fs.existsSync(distIndex)) {
    app.use(express.static(distDir));
    app.get(/^\/(?!api|ws).*/, (_req, res) => {
      res.sendFile(distIndex);
    });
  }

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[KORLANCE API Error]', err);
    const isProd = process.env.NODE_ENV === 'production';
    res.status(500).json({ error: isProd ? 'Internal Server Error' : err.message || 'Internal Server Error' });
  });

  return app;
}
