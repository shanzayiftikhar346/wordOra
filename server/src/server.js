import 'dotenv/config'; // must be first: loads the .env file
import app from './app.js';
import { connectDb } from './config/db.js';

const PORT = process.env.PORT || 5001;

async function start() {
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is missing. Create server/.env from server/.env.example.');
    process.exit(1);
  }

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    console.error('JWT_SECRET is missing or too short (use at least 32 characters). See server/.env.example.');
    process.exit(1);
  }

  await connectDb(process.env.MONGODB_URI);

  app.listen(PORT, () => {
    console.log(`WordOra API running at http://localhost:${PORT}`);
  });
}

start();