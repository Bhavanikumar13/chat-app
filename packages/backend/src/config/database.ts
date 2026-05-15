import mongoose from 'mongoose';

const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 5000;

/**
 * Connects to MongoDB Atlas using the MONGODB_URI environment variable.
 * Retries up to MAX_RETRIES times with a RETRY_DELAY_MS delay between attempts.
 * Throws an error if all retries are exhausted.
 */
export async function connectDB(): Promise<void> {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI environment variable is not set');
  }

  let attempt = 0;

  while (attempt < MAX_RETRIES) {
    attempt++;
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      });
      console.log(`MongoDB connected successfully (attempt ${attempt})`);
      return;
    } catch (err) {
      const isLastAttempt = attempt >= MAX_RETRIES;
      console.error(
        `MongoDB connection failed (attempt ${attempt}/${MAX_RETRIES}):`,
        err instanceof Error ? err.message : err,
      );

      if (isLastAttempt) {
        throw new Error(
          `Failed to connect to MongoDB after ${MAX_RETRIES} attempts: ${err instanceof Error ? err.message : String(err)}`,
        );
      }

      console.log(`Retrying in ${RETRY_DELAY_MS / 1000}s...`);
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
}
