import 'dotenv/config'; // must be first: loads the .env file
import app from './app.js';
import { connectDb } from './config/db.js';

const PORT = process.env.PORT || 5001;

async function start() {
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is missing. Create server/.env from server/.env.example.');
    process.exit(1);
  }

  await connectDb(process.env.MONGODB_URI);

  app.listen(PORT, () => {
    console.log(`WordOra API running at http://localhost:${PORT}`);
  });
}

start();
