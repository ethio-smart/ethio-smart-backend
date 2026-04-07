// dto/create-request.dto.ts
export class CreateRequestDto {
  description: string;
  tittle?:string;
  budget?: number;
  location: string;
  preferedDate?: Date;  
  categoryId: string;
  dynamicData?: Record<string, any>;
}
