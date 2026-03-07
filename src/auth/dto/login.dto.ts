import { IsString, MinLength } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class LoginDto {
  @ApiProperty({
    example: "abel.tesfaye@example.com",
    description: "Email or phone number used for login",
  })
  @IsString()
  identifier!: string;

  @ApiProperty({
    example: "StrongPass123",
    description: "Account password",
    minLength: 8,
  })
  @IsString()
  @MinLength(8)
  password!: string;
}
