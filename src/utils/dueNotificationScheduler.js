import { Op } from 'sequelize';
import db from '../models/index.js';
import { getFirebaseMessaging, sendPushToTokens } from '../config/firebase.js';

const { Account, AccountTransaction, DeviceToken, User } = db;

const CHECK_INTERVAL_MS = 60 * 1000;
let intervalHandle = null;
let initialTimeoutHandle = null;
let isRunning = false;

function computeBalance(transactions = []) {
  let udhar = 0;
  let jama = 0;
  for (const tx of transactions) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'UDHAR') udhar += amt;
    else if (tx.type === 'JAMA') jama += amt;
  }
  return Number((udhar - jama).toFixed(2));
}

function formatInr(amount) {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

/**
 * Checks for accounts whose dueDate has been reached and haven't been notified yet
 * for this dueDate, then sends an FCM push notification to all active user devices.
 */
export async function checkAndSendDueNotifications() {
  if (isRunning) return;
  isRunning = true;

  try {
    const messaging = getFirebaseMessaging();
    if (!messaging) return;

    const now = new Date();
    const candidateAccounts = await Account.findAll({
      where: {
        dueDate: {
          [Op.ne]: null,
          [Op.lte]: now,
        },
      },
      include: [
        {
          model: AccountTransaction,
          as: 'transactions',
          attributes: ['type', 'amount'],
          separate: true,
        },
      ],
    });

    const dueAccounts = candidateAccounts.filter((acc) => {
      if (!acc.dueNotifiedAt) return true;
      return new Date(acc.dueNotifiedAt).getTime() < new Date(acc.dueDate).getTime();
    });

    if (!dueAccounts.length) return;

    const deviceRows = await DeviceToken.findAll({
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'isActive'],
          where: { isActive: true },
        },
      ],
    });

    const tokens = deviceRows.map((d) => d.token).filter(Boolean);
    if (!tokens.length) {
      console.warn('[DueNotifier] Due accounts found, but no active device tokens registered yet.');
      return;
    }

    for (const account of dueAccounts) {
      const balance = computeBalance(account.transactions || []);

      if (balance <= 0) {
        account.dueNotifiedAt = now;
        await account.save();
        continue;
      }

      const { sent, invalidTokens } = await sendPushToTokens(tokens, {
        title: `Payment Due: ${account.name}`,
        body: `₹${formatInr(balance)} baki hai • Due timeline poori ho gayi hai`,
        data: {
          type: 'ACCOUNT_DUE',
          accountId: String(account.id),
        },
      });

      if (invalidTokens.length) {
        await DeviceToken.destroy({ where: { token: invalidTokens } });
      }

      if (sent > 0) {
        account.dueNotifiedAt = now;
        await account.save();
        console.log(
          `[DueNotifier] Sent due alert for account #${account.id} (${account.name}) to ${sent} device(s).`
        );
      }
    }
  } catch (error) {
    console.error('[DueNotifier] Error checking due accounts:', error.message);
  } finally {
    isRunning = false;
  }
}

export function startDueNotificationScheduler() {
  getFirebaseMessaging();

  if (initialTimeoutHandle) clearTimeout(initialTimeoutHandle);
  if (intervalHandle) clearInterval(intervalHandle);

  initialTimeoutHandle = setTimeout(() => {
    checkAndSendDueNotifications();
  }, 5000);

  intervalHandle = setInterval(() => {
    checkAndSendDueNotifications();
  }, CHECK_INTERVAL_MS);

  console.log('[DueNotifier] Scheduler started (checking every 60s).');
}

export function stopDueNotificationScheduler() {
  if (initialTimeoutHandle) {
    clearTimeout(initialTimeoutHandle);
    initialTimeoutHandle = null;
  }
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}
