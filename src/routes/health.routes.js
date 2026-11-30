import { Router } from 'express';
import sequelize from '../config/database.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    let dbStatus = 'disconnected';
    try {
      await sequelize.authenticate();
      dbStatus = 'connected';
    } catch {
      dbStatus = 'disconnected';
    }

    res.status(200).json(
      new ApiResponse(
        200,
        {
          status: 'ok',
          database: dbStatus,
          uptime: process.uptime(),
          timestamp: new Date().toISOString(),
        },
        'Server is healthy'
      )
    );
  })
);

export default router;

