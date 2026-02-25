// dto/update-service.dto.ts
import { PriceType } from '@prisma/client';

export class UpdateServiceDto {
  title?: string;
  description?: string;
  price?: number;
  priceType?: PriceType;
  isActive?: boolean;
  categoryId?: string;
}
