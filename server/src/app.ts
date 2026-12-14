import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { requireAuth, type AuthenticatedRequest } from './middleware/auth.js';
import { apiRateLimiter } from './middleware/rateLimit.js';
import analyticsRouter from './routes/analytics.js';
import authRouter from './routes/auth.js';
import contactsRouter from './routes/contacts.js';
import groupsRouter from './routes/groups.js';
import remindersRouter from './routes/reminders.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: true,
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    const dbState = mongoose.connection.readyState;
    res.json({
      status: dbState === 1 ? 'ok' : 'degraded',
      database: dbState === 1 ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    });
  });

  // Protected user avatar static delivery (prevents cross-user access)
  app.get(
    '/uploads/avatars/:ownerId/:filename',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const ownerId = String(req.params.ownerId);
      const filename = path.basename(String(req.params.filename));
      if (ownerId !== String(req.user!._id)) {
        res.status(403).json({ message: 'Access denied.' });
        return;
      }
      const fullPath = path.resolve(
        process.cwd(),
        'uploads',
        'avatars',
        ownerId,
        filename
      );
      res.sendFile(fullPath, (err) => {
        if (err && !res.headersSent) {
          res.status(404).json({ message: 'Avatar not found.' });
        }
      });
    }
  );

  app.use('/api', apiRateLimiter);
  app.use('/api/auth', authRouter);
  app.use('/api/contacts', contactsRouter);
  app.use('/api/groups', groupsRouter);
  app.use('/api/reminders', remindersRouter);
  app.use('/api/analytics', analyticsRouter);

  app.use((_req, res) => {
    res.status(404).json({ message: 'API route not found.' });
  });

  return app;
}
