import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { Op } from 'sequelize';
import env from '../config/env.js';
import db from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendOtpEmail } from '../utils/mailer.js';
import { ALL_PERMISSIONS, normalizePermissions } from '../middlewares/auth.middleware.js';

const { User, OtpCode, DeviceToken } = db;

function formatUserPayload(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    permissions: normalizePermissions(user.permissions, user.role),
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_EXPIRY_MINUTES = 10;

function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp)).digest('hex');
}

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function maskEmail(email) {
  const [local, domain] = String(email).split('@');
  if (!domain) return email;
  const visible = local.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`;
}

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );
}

async function issueAndSendOtp(email) {
  await OtpCode.update({ used: true }, { where: { email, used: false } });

  const otp = generateOtp();
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await OtpCode.create({
    email,
    codeHash: hashOtp(otp),
    expiresAt,
  });

  return sendOtpEmail({ to: email, otp });
}

export const register = asyncHandler(async (req, res) => {
  const name = (req.body.name || '').trim() || null;
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim() || null;
  const password = String(req.body.password || '');

  if (!email || !EMAIL_REGEX.test(email)) {
    throw new ApiError(400, 'Please enter a valid email address.');
  }

  if (phone && !/^[0-9+\-\s]{7,15}$/.test(phone)) {
    throw new ApiError(400, 'Please enter a valid mobile number.');
  }

  if (password.length < 4) {
    throw new ApiError(400, 'Password must be at least 4 characters.');
  }

  const existingByEmail = await User.findOne({ where: { email } });
  if (existingByEmail) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  if (phone) {
    const existingByPhone = await User.findOne({ where: { phone } });
    if (existingByPhone) {
      throw new ApiError(409, 'An account with this mobile number already exists.');
    }
  }

  const userCount = await User.count();
  const isAdminEmail = env.adminEmails.includes(email);
  const role = isAdminEmail || userCount === 0 ? 'admin' : 'user';

  const user = await User.create({
    name,
    email,
    phone,
    passwordHash: hashPassword(password),
    role,
  });

  const mailResult = await issueAndSendOtp(user.email);

  res.status(201).json(
    new ApiResponse(
      201,
      {
        email: user.email,
        maskedEmail: maskEmail(user.email),
        deliveryMode: mailResult.mode,
        expiresInMinutes: OTP_EXPIRY_MINUTES,
      },
      mailResult.delivered
        ? `Account created. OTP sent to ${maskEmail(user.email)}.`
        : `Account created. OTP generated for ${maskEmail(user.email)} (check backend console in dev mode).`
    )
  );
});

export const loginWithPassword = asyncHandler(async (req, res) => {
  const identifier = String(req.body.identifier || '').trim();
  const password = String(req.body.password || '');

  if (!identifier) {
    throw new ApiError(400, 'Please enter your mobile number or email.');
  }

  if (!password) {
    throw new ApiError(400, 'Please enter your password.');
  }

  const normalizedEmail = identifier.toLowerCase();
  const user = await User.findOne({
    where: {
      [Op.or]: [{ email: normalizedEmail }, { phone: identifier }],
    },
  });

  if (!user) {
    throw new ApiError(401, 'Invalid mobile/email or password.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'This account is disabled. Contact admin.');
  }

  if (!user.passwordHash || !verifyPassword(password, user.passwordHash)) {
    throw new ApiError(401, 'Invalid mobile/email or password.');
  }

  const mailResult = await issueAndSendOtp(user.email);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        email: user.email,
        maskedEmail: maskEmail(user.email),
        deliveryMode: mailResult.mode,
        expiresInMinutes: OTP_EXPIRY_MINUTES,
      },
      mailResult.delivered
        ? `Password verified. OTP sent to ${maskEmail(user.email)}.`
        : `Password verified. OTP generated for ${maskEmail(user.email)} (check backend console in dev mode).`
    )
  );
});

export const resendOtp = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email || !EMAIL_REGEX.test(email)) {
    throw new ApiError(400, 'Valid email is required.');
  }

  const user = await User.findOne({ where: { email } });
  if (!user || !user.isActive) {
    throw new ApiError(404, 'Active user account not found.');
  }

  const mailResult = await issueAndSendOtp(user.email);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        email: user.email,
        maskedEmail: maskEmail(user.email),
        deliveryMode: mailResult.mode,
        expiresInMinutes: OTP_EXPIRY_MINUTES,
      },
      mailResult.delivered
        ? `OTP resent to ${maskEmail(user.email)}.`
        : `OTP regenerated for ${maskEmail(user.email)} (check backend console in dev mode).`
    )
  );
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const otp = String(req.body.otp || '').trim();

  if (!email || !EMAIL_REGEX.test(email)) {
    throw new ApiError(400, 'Please enter a valid email address.');
  }

  if (!/^\d{6}$/.test(otp)) {
    throw new ApiError(400, 'Please enter a valid 6-digit OTP.');
  }

  const record = await OtpCode.findOne({
    where: {
      email,
      used: false,
      expiresAt: { [Op.gt]: new Date() },
    },
    order: [['id', 'DESC']],
  });

  if (!record || record.codeHash !== hashOtp(otp)) {
    throw new ApiError(401, 'Invalid or expired OTP.');
  }

  const user = await User.findOne({ where: { email } });
  if (!user || !user.isActive) {
    throw new ApiError(403, 'Account not found or inactive.');
  }

  record.used = true;
  await record.save();

  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken(user);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        token,
        user: formatUserPayload(user),
      },
      'Login successful'
    )
  );
});

export const getCurrentUser = asyncHandler(async (req, res) => {
  res.status(200).json(new ApiResponse(200, req.user, 'Current user fetched'));
});

export const listUsers = asyncHandler(async (_req, res) => {
  const users = await User.findAll({
    attributes: [
      'id',
      'name',
      'email',
      'phone',
      'role',
      'permissions',
      'isActive',
      'lastLoginAt',
      'createdAt',
    ],
    order: [['id', 'ASC']],
  });

  res.status(200).json(new ApiResponse(200, users.map(formatUserPayload), 'Users fetched'));
});

export const createUserByAdmin = asyncHandler(async (req, res) => {
  const name = (req.body.name || '').trim() || null;
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim() || null;
  const password = String(req.body.password || '');
  const role = String(req.body.role || 'user').toLowerCase();
  const permissions =
    role === 'admin'
      ? [...ALL_PERMISSIONS]
      : normalizePermissions(req.body.permissions, 'user');

  if (!email || !EMAIL_REGEX.test(email)) {
    throw new ApiError(400, 'Please enter a valid email address.');
  }
  if (password.length < 4) {
    throw new ApiError(400, 'Password must be at least 4 characters.');
  }
  if (!['admin', 'user'].includes(role)) {
    throw new ApiError(400, 'Role must be admin or user.');
  }

  const existingEmail = await User.findOne({ where: { email } });
  if (existingEmail) {
    throw new ApiError(409, 'Email is already registered.');
  }
  if (phone) {
    const existingPhone = await User.findOne({ where: { phone } });
    if (existingPhone) {
      throw new ApiError(409, 'Mobile number is already registered.');
    }
  }

  const created = await User.create({
    name,
    email,
    phone,
    passwordHash: hashPassword(password),
    role,
    permissions,
  });

  res.status(201).json(new ApiResponse(201, formatUserPayload(created), 'User created'));
});

export const updateUserRole = asyncHandler(async (req, res) => {
  const role = String(req.body.role || '').toLowerCase();
  if (!['admin', 'user'].includes(role)) {
    throw new ApiError(400, 'Role must be admin or user');
  }

  const targetUser = await User.findByPk(req.params.id);
  if (!targetUser) {
    throw new ApiError(404, 'User not found');
  }

  if (targetUser.id === req.user.id && role !== 'admin') {
    throw new ApiError(400, 'You cannot remove your own admin role');
  }

  targetUser.role = role;
  await targetUser.save();

  res.status(200).json(new ApiResponse(200, formatUserPayload(targetUser), 'User role updated'));
});

export const updateUserPermissions = asyncHandler(async (req, res) => {
  if (!Array.isArray(req.body.permissions)) {
    throw new ApiError(400, 'permissions must be an array');
  }

  const targetUser = await User.findByPk(req.params.id);
  if (!targetUser) {
    throw new ApiError(404, 'User not found');
  }

  if (targetUser.role === 'admin') {
    throw new ApiError(400, 'Admin users always have full permissions');
  }

  targetUser.permissions = normalizePermissions(req.body.permissions, 'user');
  await targetUser.save();

  res
    .status(200)
    .json(new ApiResponse(200, formatUserPayload(targetUser), 'User permissions updated'));
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { isActive } = req.body;
  if (typeof isActive !== 'boolean') {
    throw new ApiError(400, 'isActive must be a boolean');
  }

  const targetUser = await User.findByPk(req.params.id);
  if (!targetUser) {
    throw new ApiError(404, 'User not found');
  }

  if (targetUser.id === req.user.id && !isActive) {
    throw new ApiError(400, 'You cannot suspend your own account');
  }

  targetUser.isActive = isActive;
  await targetUser.save();

  res.status(200).json(
    new ApiResponse(
      200,
      formatUserPayload(targetUser),
      isActive ? 'User account activated' : 'User account suspended'
    )
  );
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const identifier = String(req.body.identifier || '').trim();
  if (!identifier) {
    throw new ApiError(400, 'Please enter your mobile number or email.');
  }

  const normalizedEmail = identifier.toLowerCase();
  const user = await User.findOne({
    where: {
      [Op.or]: [{ email: normalizedEmail }, { phone: identifier }],
    },
  });

  if (!user) {
    throw new ApiError(404, 'No account found with this mobile number or email.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'This account is disabled. Contact admin.');
  }

  const mailResult = await issueAndSendOtp(user.email);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        email: user.email,
        maskedEmail: maskEmail(user.email),
        deliveryMode: mailResult.mode,
        expiresInMinutes: OTP_EXPIRY_MINUTES,
      },
      mailResult.delivered
        ? `Password reset OTP sent to ${maskEmail(user.email)}.`
        : `Reset OTP generated for ${maskEmail(user.email)} (check backend console in dev mode).`
    )
  );
});

export const resetPassword = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const otp = String(req.body.otp || '').trim();
  const newPassword = String(req.body.newPassword || '');

  if (!email || !EMAIL_REGEX.test(email)) {
    throw new ApiError(400, 'Valid email is required.');
  }
  if (!/^\d{6}$/.test(otp)) {
    throw new ApiError(400, 'Please enter a valid 6-digit OTP.');
  }
  if (newPassword.length < 4) {
    throw new ApiError(400, 'New password must be at least 4 characters.');
  }

  const record = await OtpCode.findOne({
    where: {
      email,
      used: false,
      expiresAt: { [Op.gt]: new Date() },
    },
    order: [['id', 'DESC']],
  });

  if (!record || record.codeHash !== hashOtp(otp)) {
    throw new ApiError(401, 'Invalid or expired OTP.');
  }

  const user = await User.findOne({ where: { email } });
  if (!user || !user.isActive) {
    throw new ApiError(403, 'Account not found or inactive.');
  }

  record.used = true;
  await record.save();

  user.passwordHash = hashPassword(newPassword);
  await user.save();

  res.status(200).json(new ApiResponse(200, null, 'Password reset successful. Please login.'));
});

export const changePassword = asyncHandler(async (req, res) => {
  const currentPassword = String(req.body.currentPassword || '');
  const newPassword = String(req.body.newPassword || '');

  if (!currentPassword) {
    throw new ApiError(400, 'Please enter your current password.');
  }
  if (newPassword.length < 4) {
    throw new ApiError(400, 'New password must be at least 4 characters.');
  }

  const user = await User.findByPk(req.user.id);
  if (!user || !user.isActive) {
    throw new ApiError(404, 'User not found.');
  }

  if (!user.passwordHash || !verifyPassword(currentPassword, user.passwordHash)) {
    throw new ApiError(401, 'Current password is incorrect.');
  }

  user.passwordHash = hashPassword(newPassword);
  await user.save();

  res.status(200).json(new ApiResponse(200, null, 'Password changed successfully.'));
});

export const saveFcmToken = asyncHandler(async (req, res) => {
  const token = String(req.body.token || '').trim();
  const platform = String(req.body.platform || 'android').trim().slice(0, 30) || 'android';

  if (!token) {
    throw new ApiError(400, 'FCM token is required');
  }

  await DeviceToken.upsert({
    userId: req.user.id,
    token,
    platform,
    lastUsedAt: new Date(),
  });

  res.status(200).json(new ApiResponse(200, null, 'Push notification token saved'));
});

export const removeFcmToken = asyncHandler(async (req, res) => {
  const token = String(req.body?.token || '').trim();
  if (token) {
    await DeviceToken.destroy({ where: { userId: req.user.id, token } });
  }
  res.status(200).json(new ApiResponse(200, null, 'Push notification token removed'));
});
