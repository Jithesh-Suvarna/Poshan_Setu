import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { initSchema } from './server/db/schema.ts';
import { seedDatabaseIfEmpty } from './server/db/seed.ts';
import authRoutes from './server/routes/authRoutes.ts';
import childRoutes from './server/routes/childRoutes.ts';
import nutritionRoutes from './server/routes/nutritionRoutes.ts';
import operationsRoutes from './server/routes/operationsRoutes.ts';

async function startServer() {
  initSchema();
  seedDatabaseIfEmpty();

  const app = express();
  app.use(express.json({ limit: '10mb' }));

  const allowedOrigins = (process.env.ALLOWED_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && (allowedOrigins.length === 0 || allowedOrigins.includes(origin))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    } else if (allowedOrigins.length === 0) {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', database: 'sqlite', service: 'Smart Anganwadi Nutrition System' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', childRoutes);
  app.use('/api', nutritionRoutes);
  app.use('/api', operationsRoutes);

  // Explicit 404 for unknown API paths so they never fall through to HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Anganwadi Nutrition System listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
