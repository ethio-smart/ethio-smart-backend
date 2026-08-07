import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from './email.service'; // import EmailService

@Injectable()
export class OtpService {
  constructor(
    private prisma: PrismaService,
    private emailService: EmailService, // inject EmailService
  ) {}

  async generate(email: string) {
    console.log('hello');
    
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    await this.prisma.otp.create({
      data: {
        email,
        code,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
      },
    });

    // Log OTP to terminal for easy debugging
    console.log(`\n==========================`);
    console.log(`📧 OTP for ${email}: ${code}`);
    console.log(`==========================\n`);

    try {
      await this.emailService.sendOtpEmail(email, code);
      return { message: 'OTP generated and sent via email' };
    } catch (error) {
      console.error('Error sending OTP via email:', error);
      throw new Error('Failed to send OTP email');
    }
  }

  async verify(email: string, code: string) {
    const otp = await this.prisma.otp.findFirst({
      where: {
        email,
        code,
        expiresAt: { gt: new Date() },
      },
    });

    if (!otp) {
      throw new UnauthorizedException('Invalid or expired OTP');
    }

    await this.prisma.otp.deleteMany({ where: { email } });
    return true;
  }
}
