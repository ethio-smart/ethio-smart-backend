import { Injectable, Logger } from '@nestjs/common';
import * as admin from 'firebase-admin';

export interface FcmSendResult {
  successCount: number;
  failureCount: number;
  invalidTokens: string[];
}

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
  ): Promise<FcmSendResult> {
    if (!tokens.length) {
      return {
        successCount: 0,
        failureCount: 0,
        invalidTokens: [],
      };
    }

    if (!admin.apps.length) {
      this.logger.warn(
        'Attempted to send FCM message but Firebase Admin is not initialized.',
      );
      return {
        successCount: 0,
        failureCount: tokens.length,
        invalidTokens: [],
      };
    }

    try {
      const response = await admin.messaging().sendEachForMulticast({
        tokens,
        notification: { title, body },
        data,
      });

      const invalidTokens: string[] = [];
response.responses.forEach((res, index) => {
  if (!res.success) {
    const code = res.error?.code;

    this.logger.error(
      `FCM error for token ${tokens[index]}: ${code}`,
    );

    if (
      code === 'messaging/registration-token-not-registered' ||
      code === 'messaging/invalid-registration-token'
    ) {
      invalidTokens.push(tokens[index]);
    }
  }
});

      return {
        successCount: response.successCount,
        failureCount: response.failureCount,
        invalidTokens,
      };
    } catch (error) {
      this.logger.error('Failed to send FCM multicast message', error as Error);
      return {
        successCount: 0,
        failureCount: tokens.length,
        invalidTokens: [],
      };
    }
  }
}


