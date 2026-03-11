declare module "sib-api-v3-sdk" {
  export class TransactionalEmailsApi {
    sendTransacEmail(payload: unknown): Promise<unknown>;
  }

  export class ApiClient {
    static instance: {
      authentications: Record<string, { apiKey: string | undefined }>;
    };
  }
}
