import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from "@nestjs/common";

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private apiInstance: {
    sendTransacEmail: (payload: unknown) => Promise<unknown>;
  } | null = null;

  constructor() {
    this.initializeClient();
  }

  private initializeClient() {
    try {
      // Lazy require keeps app booting even if optional email provider SDK is absent.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const SibApiV3Sdk = require("sib-api-v3-sdk") as {
        ApiClient: {
          instance: {
            authentications: Record<string, { apiKey?: string }>;
          };
        };
        TransactionalEmailsApi: new () => {
          sendTransacEmail: (payload: unknown) => Promise<unknown>;
        };
      };

      const client = SibApiV3Sdk.ApiClient.instance;
      client.authentications["api-key"].apiKey = process.env.BREVO_SMTP_PASS;
      this.apiInstance = new SibApiV3Sdk.TransactionalEmailsApi();
    } catch (error) {
      this.apiInstance = null;
      this.logger.warn(
        "sib-api-v3-sdk is not installed; OTP emails are disabled until the package is installed.",
      );
      this.logger.debug(error instanceof Error ? error.message : String(error));
    }
  }

  async sendOtpEmail(email: string, otp: string) {
    console.log("you good");

    if (!this.apiInstance) {
      throw new InternalServerErrorException(
        "Email provider is not configured. Install sib-api-v3-sdk to enable OTP emails.",
      );
    }

    const sendSmtpEmail = {
      sender: { email: "sinbikila21@gmail.com", name: "Ethio-smart" },
      to: [{ email }],
      subject: "Your OTP Code",
      textContent: `Your OTP is: ${otp}. It will expire in 10 minutes.`,
      htmlContent: `<p>Your OTP is: <b>${otp}</b>. It will expire in 10 minutes.</p>`,
    };

    return this.apiInstance.sendTransacEmail(sendSmtpEmail);
  }
}
