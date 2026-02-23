import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { OtpService } from '../auth/otp.service'
import * as bcrypt from 'bcrypt';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private readonly otpService: OtpService,
  ) {}

async register(registerDto: RegisterDto) {
  const existingUser = await this.prisma.user.findUnique({
    where: { email: registerDto.email },
  });

  if (existingUser) {
    throw new ConflictException('User already exists');
  }

  const hashedPassword = await bcrypt.hash(registerDto.password, 10);

  const user = await this.prisma.user.create({
    data: {
      firstName: registerDto.firstName,
      lastName: registerDto.lastName,
      email: registerDto.email,
      phone: registerDto.phone,
      password: hashedPassword,
      role: registerDto.role || 'USER',
      isVerified: false,
    },
  });

  await this.otpService.generate(user.email);

  return {
    message: 'User created. OTP sent to email.',
  };
}

  async login(loginDto: LoginDto) {
const user = await this.prisma.user.findFirst({
  where: {
    OR: [
      { email: loginDto.identifier },
      { phone: loginDto.identifier },
    ],
  },
});
console.log('LOGIN IDENTIFIER:', loginDto.identifier);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatch = await bcrypt.compare(
      loginDto.password,
      user.password,
    );

    if (!passwordMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    return {
      access_token: this.jwtService.sign(payload),
      user,
    };
  }

 async verifyRegistration(email: string, code: string) {
  await this.otpService.verify(email, code);

  await this.prisma.user.update({
    where: { email },
    data: { isVerified: true },
  });

  return {
    message: 'Account verified successfully',
  };
}
  //////////////////////////////////////////////////////


  async logout() {
    // For JWT systems, logout is usually handled client-side
    return {
      message: 'Logged out successfully',
    };
  }
}