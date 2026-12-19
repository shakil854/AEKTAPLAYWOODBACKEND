import { Router } from 'express';
import {
  loginWithPassword,
  resendOtp,
  verifyOtp,
  forgotPassword,
  resetPassword,
  changePassword,
  getCurrentUser,
  listUsers,
  createUserByAdmin,
  updateUserRole,
  updateUserPermissions,
  updateUserStatus,
  saveFcmToken,
  removeFcmToken,
} from '../controllers/auth.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.post('/login', loginWithPassword);
router.post('/resend-otp', resendOtp);
router.post('/verify-otp', verifyOtp);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/change-password', authenticate, changePassword);
router.post('/fcm-token', authenticate, saveFcmToken);
router.delete('/fcm-token', authenticate, removeFcmToken);
router.get('/me', authenticate, getCurrentUser);
router
  .route('/users')
  .get(authenticate, authorize('admin'), listUsers)
  .post(authenticate, authorize('admin'), createUserByAdmin);
router.patch('/users/:id/role', authenticate, authorize('admin'), updateUserRole);
router.patch('/users/:id/permissions', authenticate, authorize('admin'), updateUserPermissions);
router.patch('/users/:id/status', authenticate, authorize('admin'), updateUserStatus);

export default router;
