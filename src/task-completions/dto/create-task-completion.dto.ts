export class CreateTaskCompletionDto {
  bookingId: string;
  completionNote?: string;
  dynamicData?: Record<string, any>;
  
}
