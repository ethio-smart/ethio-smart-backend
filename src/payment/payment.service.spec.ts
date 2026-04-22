import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { PaymentService } from './payment.service';
import { ChapaConfigService } from './chapa/chapa.config.service';
import { ChapaUtilsService } from './chapa/chapa.util.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

describe('PaymentService', () => {
  let service: PaymentService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentService,
        { provide: HttpService, useValue: { post: jest.fn(), get: jest.fn() } },
        { provide: ChapaConfigService, useValue: { secretKey: 'test', webhookSecret: 'test' } },
        { provide: ChapaUtilsService, useValue: { generateTxRef: jest.fn() } },
        { provide: PrismaService, useValue: {} },
        { provide: NotificationsService, useValue: { enqueueNotification: jest.fn() } },
      ],
    }).compile();

    service = module.get<PaymentService>(PaymentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
