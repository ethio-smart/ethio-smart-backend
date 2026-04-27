import { Injectable } from "@nestjs/common";
import { HttpService } from "@nestjs/axios";
import { lastValueFrom } from "rxjs";
import { ChapaConfigService } from "../../payment/chapa/chapa.config.service";

export type ChapaTransferInitRequest = {
  account_number: string;
  amount: number;
  bank_code: string | number;
  account_name?: string;
  currency?: string;
  reference?: string;
};

export type ChapaBank = {
  id?: string | number;
  name?: string;
  code?: string | number;
  bank_code?: string | number;
};

@Injectable()
export class ChapaTransfersService {
  constructor(
    private readonly http: HttpService,
    private readonly chapaConfig: ChapaConfigService,
  ) {}

  async listBanks(): Promise<any> {
    const url = `${this.chapaConfig.baseUrl}/banks`;
    const res = await lastValueFrom(
      this.http.get(url, {
        headers: { Authorization: `Bearer ${this.chapaConfig.secretKey}` },
      }),
    );
    return res.data;
  }

  async initiateTransfer(payload: ChapaTransferInitRequest) {
    const url = `${this.chapaConfig.baseUrl}/transfers`;
    const res = await lastValueFrom(
      this.http.post(url, payload, {
        headers: { Authorization: `Bearer ${this.chapaConfig.secretKey}` },
      }),
    );
    return res.data;
  }

  async verifyTransfer(reference: string) {
    const url = `${this.chapaConfig.baseUrl}/transfers/verify/${reference}`;
    const res = await lastValueFrom(
      this.http.get(url, {
        headers: { Authorization: `Bearer ${this.chapaConfig.secretKey}` },
      }),
    );
    return res.data;
  }
}

