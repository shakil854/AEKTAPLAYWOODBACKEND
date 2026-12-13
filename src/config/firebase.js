import fs from 'node:fs';
import path from 'node:path';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';

let messagingInstance = null;
let initAttempted = false;

function loadServiceAccount() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (projectId && clientEmail && privateKey) {
    return {
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, '\n'),
    };
  }

  const keyPath = path.resolve(
    process.cwd(),
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH || 'serviceAccountKey.json'
  );

  if (!fs.existsSync(keyPath)) {
    return null;
  }

  return JSON.parse(fs.readFileSync(keyPath, 'utf8'));
}

export function getFirebaseMessaging() {
  if (messagingInstance) return messagingInstance;
  if (initAttempted) return null;

  initAttempted = true;
  try {
    const serviceAccount = loadServiceAccount();
    if (!serviceAccount) {
      console.warn(
        '[Firebase] serviceAccountKey.json not found. Push notifications are disabled until configured.'
      );
      return null;
    }

    const app = getApps().length
      ? getApps()[0]
      : initializeApp({
          credential: cert(serviceAccount),
        });

    messagingInstance = getMessaging(app);
    console.log('[Firebase] Admin Messaging initialized.');
    return messagingInstance;
  } catch (error) {
    console.error('[Firebase] Failed to initialize:', error.message);
    return null;
  }
}

/**
 * Send a high-priority push notification to one or more FCM tokens.
 * Android TTL (14 days) + high priority ensures FCM queues the message
 * when mobile data is off and delivers it as soon as connectivity returns.
 */
export async function sendPushToTokens(tokens, { title, body, data = {} }) {
  const uniqueTokens = [...new Set((tokens || []).filter(Boolean))];
  if (!uniqueTokens.length) {
    return { sent: 0, invalidTokens: [] };
  }

  const messaging = getFirebaseMessaging();
  if (!messaging) {
    return { sent: 0, invalidTokens: [] };
  }

  const stringData = Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, String(v ?? '')])
  );

  const response = await messaging.sendEachForMulticast({
    tokens: uniqueTokens,
    notification: { title, body },
    data: stringData,
    android: {
      priority: 'high',
      ttl: 14 * 24 * 60 * 60 * 1000,
      notification: {
        channelId: 'due_alerts',
        sound: 'default',
        priority: 'max',
      },
    },
  });

  const invalidTokens = [];
  response.responses.forEach((res, idx) => {
    if (!res.success) {
      const code = res.error?.code || '';
      if (
        code === 'messaging/registration-token-not-registered' ||
        code === 'messaging/invalid-registration-token'
      ) {
        invalidTokens.push(uniqueTokens[idx]);
      }
    }
  });

  return { sent: response.successCount, invalidTokens };
}
