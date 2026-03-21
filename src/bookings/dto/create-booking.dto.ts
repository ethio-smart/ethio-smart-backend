export class CreateBookingDto {
  // Existing service request that the customer is booking
  serviceRequestId: string;

  // Tasker that will fulfill this booking
  taskerId?: string;

  // Optional amount – if omitted, we will fall back to the request budget when initializing payment
  amount?: number;
}




