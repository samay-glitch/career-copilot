import type { Request, Response } from 'express';
import { getDatabaseStatus } from '../config/database';
import { env } from '../config/env';

export function getHealth(_req: Request, res: Response): void {
  const dbStatus = getDatabaseStatus();

  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'career-copilot-backend',
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      database: {
        status: dbStatus,
        connected: dbStatus === 'connected',
      },
    },
  });
}
