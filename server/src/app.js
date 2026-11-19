import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { requireJson } from './middleware/requireJson.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';

const app = express();

app.use(helmet());          // safe security headers
app.use(morgan('dev'));     // prints each request in the terminal
app.use(requireJson);       // JSON-only for POST, PUT, PATCH, DELETE
app.use(express.json({ limit: '5mb' })); // documents can be large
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

// Later stages add their routes here.

app.use(notFound);
app.use(errorHandler);

export default app;