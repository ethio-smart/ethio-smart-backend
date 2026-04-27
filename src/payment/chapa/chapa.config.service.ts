import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ChapaConfigService {
  constructor(private configService: ConfigService) {}

  get secretKey(): string {
    const key = this.configService.get<string>('CHAPA_SECRET_KEY');
    if (!key) {
      throw new Error('CHAPA_SECRET_KEY is not defined');
    }
    return key;
  }

  get publicKey(): string {
    const key = this.configService.get<string>('CHAPA_PUBLIC_KEY');
    if (!key) {
      throw new Error('CHAPA_PUBLIC_KEY is not defined');
    }
    return key;
  }

  get baseUrl(): string {
    const raw =
      this.configService.get<string>("CHAPA_BASE_URL") ||
      "https://api.chapa.co/v1";
    const trimmed = raw.replace(/\/+$/, "");
    // Allow users to set CHAPA_BASE_URL to either:
    // - https://api.chapa.co
    // - https://api.chapa.co/v1
    // Normalize to the v1 base URL for internal API calls.
    if (trimmed.endsWith("/v1")) return trimmed;
    return `${trimmed}/v1`;
  }

  get webhookSecret(): string {
    return (
      this.configService.get<string>('CHAPA_WEBHOOK_SECRET') ||
      this.secretKey
    );
  }
}