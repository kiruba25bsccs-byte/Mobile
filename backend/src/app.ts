import cors from 'cors';
import express from 'express';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import aiRoutes from './routes/aiRoutes';
import authRoutes from './routes/authRoutes';
import captureRoutes from './routes/captureRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import learningRoutes from './routes/learningRoutes';
import lectureRoutes from './routes/lectureRoutes';
import profileRoutes from './routes/profileRoutes';
import searchRoutes from './routes/searchRoutes';
import shareRoutes from './routes/shareRoutes';
import transcriptionRoutes from './routes/transcriptionRoutes';
import { isOpenAIConfigured } from './services/openaiService';
import { logger } from './utils/logger';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',') }));
  app.use(express.json({ limit: '2mb' }));

  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      logger.debug(`${req.method} ${req.originalUrl}`, {
        statusCode: res.statusCode,
        durationMs: Date.now() - start,
      });
    });
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'lecturelens-backend',
      environment: env.nodeEnv,
      openaiConfigured: isOpenAIConfigured(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/lectures', lectureRoutes);
  app.use('/api', captureRoutes);
  app.use('/api', transcriptionRoutes);
  app.use('/api', aiRoutes);
  app.use('/api', learningRoutes);
  app.use('/api', searchRoutes);
  app.use('/api', shareRoutes);
  app.use('/api', profileRoutes);

  // Serve exported Expo Web frontend from the same localhost origin when available
  const frontendDistPath = path.resolve(__dirname, '../../frontend/dist');
  if (fs.existsSync(frontendDistPath)) {
    app.use(express.static(frontendDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(frontendDistPath, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
