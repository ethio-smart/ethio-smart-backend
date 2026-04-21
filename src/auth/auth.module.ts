import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './jwt.strategy';
import { OtpService } from './otp.service';
import { EmailService } from './email.service'; 
@Module({
   imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET,
      signOptions: { expiresIn: '24h' },
    }),
  ],           
  providers: [AuthService,OtpService,JwtStrategy,EmailService],
  controllers: [AuthController]
})
export class AuthModule {}





