import { Controller, Post, Body } from "@nestjs/common";
import { AuthService } from "./auth.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { ApiBody, ApiOkResponse, ApiTags } from "@nestjs/swagger";
// import { RolesGuard } from './roles.guard';
// import { Roles } from './roles.decorator';

@ApiTags("Auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("signup")
  @ApiBody({ type: RegisterDto })
  @ApiOkResponse({
    schema: {
      example: {
        message: "User created. OTP sent to email.",
      },
    },
  })
  async signup(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Post("verify-signup")
  @ApiBody({
    schema: {
      type: "object",
      required: ["email", "code"],
      properties: {
        email: {
          type: "string",
          format: "email",
          example: "abel.tesfaye@example.com",
        },
        code: {
          type: "string",
          example: "123456",
        },
      },
    },
  })
  @ApiOkResponse({
    schema: {
      example: {
        message: "Account verified successfully",
      },
    },
  })
  async verifySignup(@Body("email") email: string, @Body("code") code: string) {
    return this.authService.verifyRegistration(email, code);
  }

  @Post("login")
  @ApiBody({ type: LoginDto })
  @ApiOkResponse({
    schema: {
      example: {
        access_token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
        user: {
          id: "c9f4c8a5-4c3a-4f5b-91d0-3e28e3aef123",
          firstName: "Abel",
          lastName: "Tesfaye",
          email: "abel.tesfaye@example.com",
          phone: "+251911223344",
          role: "USER",
          isVerified: true,
        },
      },
    },
  })
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }
}
