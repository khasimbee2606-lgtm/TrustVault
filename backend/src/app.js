import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { env } from './config/env.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import documentRoutes from './routes/documents.js';
import auditLogRoutes from './routes/auditLogs.js';
import invitationRoutes from './routes/invitations.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = new Set(
    String(env.CLIENT_ORIGIN || '')
      .split(',')
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  );
  allowedOrigins.add('https://trust-vault-kappa-one.vercel.app');

  const allowedOriginPatterns = [
    /^https:\/\/[a-z0-9-]+\.vercel\.app$/i,
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i,
  ];

  const corsOptions = {
    origin: (origin, callback) => {
      const normalized = origin ? origin.replace(/\/+$/, '') : '';
      if (
        !normalized ||
        allowedOrigins.has(normalized) ||
        allowedOriginPatterns.some((pattern) => pattern.test(normalized))
      ) {
        return callback(null, true);
      }
      const corsErr = new Error(`CORS origin not allowed: ${normalized}`);
      corsErr.status = 403;
      return callback(corsErr);
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Idempotency-Key', 'Range'],
    exposedHeaders: ['Content-Disposition', 'Content-Range', 'Accept-Ranges', 'Content-Length'],
    optionsSuccessStatus: 204,
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  if (env.NODE_ENV !== 'test') {
    const authLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 100,
      standardHeaders: true,
      legacyHeaders: false,
      skip: (req) => req.method === 'OPTIONS',
      message: { error: 'Too many authentication requests, please try again later.' },
    });
    app.use('/api/auth/login', authLimiter);
    app.use('/api/auth/register', authLimiter);
  }

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'trustvault-api' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/documents', documentRoutes);
  app.use('/api/audit-logs', auditLogRoutes);
  app.use('/api/invitations', invitationRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  app.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          error: `File exceeds maximum allowed size of ${Math.round(env.MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB`,
        });
      }
      return res.status(400).json({ error: err.message });
    }

    if (process.env.NODE_ENV !== 'test') {
      console.error('[TrustVault API Error]', err);
    }

    return res.status(err.status || 500).json({
      error: err.message || 'Internal server error',
    });
  });

  return app;
}
