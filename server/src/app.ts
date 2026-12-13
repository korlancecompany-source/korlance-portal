import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { CONFIG, PROJECT_ROOT } from './config.js';
import { adminRouter } from './routes/adminRoutes.js';
import { authRouter } from './routes/authRoutes.js';
import { examRouter } from './routes/examRoutes.js';
import { recruitmentRouter } from './routes/recruitmentRoutes.js';

export function createApp() {
  const app = express();
  const allowedOrigins = new Set([
    CONFIG.clientOrigin,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    `http://localhost:${CONFIG.port}`,
  ]);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin) || process.env.NODE_ENV === 'production') {
          callback(null, true);
          return;
        }
        callback(null, true);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));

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
    res.status(500).json({ error: err.message || 'Internal Server Error' });
  });

  return app;
}
