import { Router } from 'express';
import {
  getPlyOverview,
  createThickness,
  updateThickness,
  deleteThickness,
  createSize,
  deleteSize,
} from '../controllers/ply.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', getPlyOverview);

router.post('/thicknesses', createThickness);
router.patch('/thicknesses/:id', updateThickness);
router.delete('/thicknesses/:id', authorize('admin'), deleteThickness);

router.post('/sizes', createSize);
router.delete('/sizes/:id', authorize('admin'), deleteSize);

export default router;
