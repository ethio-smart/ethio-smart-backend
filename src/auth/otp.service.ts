import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as nodemailer from 'nodemailer';

@Injectable()
export class OtpService {
  
  constructor(private prisma: PrismaService) {}



  async generate(email: string) {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
  console.log(code);
  console.log(email);
  
    await this.prisma.otp.create({
      data: {
        email,
        code,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
      },
    });
   // Set up Nodemailer transporter
    const transporter = nodemailer.createTransport({
      service: 'Gmail', // or your email provider
      auth: {
        user: process.env.EMAIL,          // your email
        pass: process.env.EMAIL_PASSWORD, // app password or SMTP password
      },
        debug: true,
        logger: true,
    });

    // Email content
    const mailOptions = {
      from: process.env.EMAIL,
      to: email,
      subject: 'Your OTP Code',
      text: `Your OTP code is: ${code}`,
      html: `<p>Your OTP code is: <b>${code}</b></p>`,
    };

    // Send email
    try {
      await transporter.sendMail(mailOptions);
      return { message: 'OTP generated and sent via email' };
    } catch (error) {
      console.error('Error sending OTP email:', error);
      throw new Error('Failed to send OTP email');
    }
  }

  //////////////////////////////////////////////////////
  // VERIFY OTP
  //////////////////////////////////////////////////////

  async verify(email: string, code: string) {
    const otp = await this.prisma.otp.findFirst({
      where: {
        email,
        code,
        expiresAt: {
          gt: new Date(),
        },
      },
    });

    if (!otp) {
      throw new UnauthorizedException('Invalid or expired OTP');
    }

    await this.prisma.otp.deleteMany({
      where: { email },
    });

    return true;
  }
}