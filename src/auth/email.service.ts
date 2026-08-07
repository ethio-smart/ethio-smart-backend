import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from "@nestjs/common";
import * as nodemailer from "nodemailer";

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor() {
    this.initializeClient();
  }

  private initializeClient() {
    try {
      const email = process.env.EMAIL;
      const password = process.env.EMAIL_PASSWORD;

      if (!email || !password) {
        this.logger.warn(
          "EMAIL or EMAIL_PASSWORD not set in environment variables. OTP emails are disabled.",
        );
        return;
      }

      this.transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: email,
          pass: password,
        },
      });

      this.logger.log("Email service initialized with Gmail");
    } catch (error) {
      this.transporter = null;
      this.logger.error(
        "Failed to initialize email service:",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  async sendOtpEmail(email: string, otp: string) {
    if (!this.transporter) {
      throw new InternalServerErrorException(
        "Email service is not configured. Check EMAIL and EMAIL_PASSWORD environment variables.",
      );
    }

    const mailOptions = {
      from: `"Ethio-smart" <${process.env.EMAIL}>`,
      to: email,
      subject: "Your OTP Code",
      text: `Your OTP is: ${otp}. It will expire in 10 minutes.`,
      html: `<p>Your OTP is: <b>${otp}</b>. It will expire in 10 minutes.</p>`,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      this.logger.log(`OTP email sent successfully to ${email}`);
    } catch (error) {
      this.logger.error(
        "Failed to send OTP email:",
        error instanceof Error ? error.message : String(error),
      );
      throw new InternalServerErrorException("Failed to send OTP email");
    }
  }
}
