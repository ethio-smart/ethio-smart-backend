import { Injectable } from '@nestjs/common';
import * as SibApiV3Sdk from 'sib-api-v3-sdk';


@Injectable()
export class EmailService {
  private apiInstance: SibApiV3Sdk.TransactionalEmailsApi;

  constructor() {
    const client = SibApiV3Sdk.ApiClient.instance;
    client.authentications['api-key'].apiKey = process.env.BREVO_SMTP_PASS;
    this.apiInstance = new SibApiV3Sdk.TransactionalEmailsApi();
  }

  async sendOtpEmail(email: string, otp: string) {
    console.log('you good');
    
    const sendSmtpEmail = {
      sender: { email: 'sinbikila21@gmail.com', name: 'Ethio-smart' },
      to: [{ email }],
      subject: 'Your OTP Code',
      textContent: `Your OTP is: ${otp}. It will expire in 10 minutes.`,
      htmlContent: `<p>Your OTP is: <b>${otp}</b>. It will expire in 10 minutes.</p>`,
    };

    return this.apiInstance.sendTransacEmail(sendSmtpEmail);
  }
}
