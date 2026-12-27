import mongoose from 'mongoose';
import { env } from './env';

export type DatabaseStatus =
  | 'connected'
  | 'connecting'
  | 'disconnecting'
  | 'disconnected'
  | 'not_configured'
  | 'error';

let lastConnectionFailed = false;

export async function connectDatabase(): Promise<DatabaseStatus> {
  if (!env.MONGODB_URI) {
    console.warn('[database] MONGODB_URI is not configured. Running without database connection.');
    return 'not_configured';
  }

  try {
    lastConnectionFailed = false;
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.info('[database] Connected to MongoDB.');
    return 'connected';
  } catch (error) {
    lastConnectionFailed = true;
    const message = error instanceof Error ? error.message : 'Unknown connection error';
    console.error(`[database] Failed to connect to MongoDB: ${message}`);
    return 'error';
  }
}

export function getDatabaseStatus(): DatabaseStatus {
  if (!env.MONGODB_URI) {
    return 'not_configured';
  }

  if (lastConnectionFailed && mongoose.connection.readyState === 0) {
    return 'error';
  }

  switch (mongoose.connection.readyState) {
    case 1:
      return 'connected';
    case 2:
      return 'connecting';
    case 3:
      return 'disconnecting';
    case 0:
    default:
      return 'disconnected';
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.info('[database] Disconnected from MongoDB.');
  }
}
