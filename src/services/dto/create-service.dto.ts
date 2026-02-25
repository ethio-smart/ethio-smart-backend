// dto/create-service.dto.ts
import { PriceType } from '@prisma/client';

export class CreateServiceDto {
  title: string;
  description: string;
  price: number;
  priceType: PriceType;
  categoryId: string;
}
