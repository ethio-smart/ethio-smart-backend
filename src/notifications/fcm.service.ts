import { Injectable, Logger } from '@nestjs/common';
import * as admin from 'firebase-admin';

@Injectable()
export class FcmService {
  private readonly logger = new Logger(FcmService.name);

  constructor() {
    if (!admin.apps.length) {
      const projectId = process.env.FCM_PROJECT_ID;
      const clientEmail = process.env.FCM_CLIENT_EMAIL;
      const privateKey = process.env.FCM_PRIVATE_KEY?.replace(/\\n/g, '\n');

      if (!projectId || !clientEmail || !privateKey) {
        this.logger.warn(
          'FCM credentials are not fully configured. Push notifications will be disabled.',
        );
        return;
      }

      admin.initializeApp({
        credential: admin.credential.cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      });

      this.logger.log('Firebase Admin initialized for FCM.');
    }
  }

  async sendMulticast(
    tokens: string[],
    title: string,
    body: string,
    data?: Record<string, string>,
  ): Promise<void> {
    if (!tokens.length) {
      return;
    }

    if (!admin.apps.length) {
      this.logger.warn(
        'Attempted to send FCM message but Firebase Admin is not initialized.',
      );
      return;
    }

    try {
      await admin.messaging().sendEachForMulticast({
        tokens,
        notification: { title, body },
        data,
      });
    } catch (error) {
      this.logger.error('Failed to send FCM multicast message', error as Error);
    }
  }
}


