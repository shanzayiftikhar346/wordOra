import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { requireJson } from './middleware/requireJson.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import sharedRoutes from './routes/sharedRoutes.js';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();

app.use(helmet());          // safe security headers
app.use(morgan('dev'));     // prints each request in the terminal
app.use(requireJson);       // JSON-only for POST, PUT, PATCH, DELETE

// Documents can be large (and an import sends many at once).
// Everything else only needs a small body.
app.use('/api/documents', express.json({ limit: '20mb' }));
app.use(express.json({ limit: '100kb' }));

app.use(cookieParser());    // lets us read the login cookie

// Health check: is the server up, and is the database connected?
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'not connected',
    time: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/shared', sharedRoutes);
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../dist');
app.use(express.static(dist));
app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
app.use(notFound);
app.use(errorHandler);

export default app;
