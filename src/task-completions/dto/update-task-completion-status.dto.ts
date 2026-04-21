import { TaskCompletionStatus } from '@prisma/client';

export class UpdateTaskCompletionStatusDto {
  status: TaskCompletionStatus;
}
