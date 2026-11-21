import mongoose from 'mongoose';

// Connects to MongoDB. If it fails, we stop the server with a clear message.
export async function connectDb(uri) {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    console.log(`MongoDB connected (database: ${mongoose.connection.name})`);
  } catch (error) {
    console.error('Could not connect to MongoDB.');
    console.error(error.message);
    console.error(
      'Check: 1) the password in MONGODB_URI, 2) your IP is allowed in Atlas Network Access, 3) your internet connection.'
    );
    process.exit(1);
  }
}
