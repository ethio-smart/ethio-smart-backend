export class CreateRequestFromServiceDto {
  location: string;
  preferedDate?: Date;
  notes?: string;
  dynamicData?: Record<string, any>;
}
