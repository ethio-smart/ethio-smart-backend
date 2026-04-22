import { CanActivate, ExecutionContext, INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppController } from '../src/app.controller';
import { AppService } from '../src/app.service';
import { AuthController } from '../src/auth/auth.controller';
import { AuthService } from '../src/auth/auth.service';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import { UsersController as PublicUsersController } from '../src/users/users.controller';
import { UsersService as PublicUsersService } from '../src/users/users.service';
import { ServicesController } from '../src/services/services.controller';
import { ServicesService } from '../src/services/services.service';
import { CategoriesController } from '../src/category/category.controller';
import { CategoriesService } from '../src/category/category.service';
import { PaymentsController } from '../src/payment/payment.controller';
import { PaymentService } from '../src/payment/payment.service';
import { BookingsController } from '../src/bookings/bookings.controller';
import { BookingsService } from '../src/bookings/bookings.service';
import { RequestController } from '../src/request/request.controller';
import { RequestService } from '../src/request/request.service';
import { NotificationsController } from '../src/notifications/notifications.controller';
import { NotificationsService } from '../src/notifications/notifications.service';
import { DisputesController } from '../src/disputes/disputes.controller';
import { DisputesService } from '../src/disputes/disputes.service';
import { TaskCompletionsController } from '../src/task-completions/task-completions.controller';
import { TaskCompletionsService } from '../src/task-completions/task-completions.service';
import { AiController } from '../src/ai/ai.controller';
import { AiService } from '../src/ai/ai.service';
import { ResumeService } from '../src/ai/resume/resume.service';
import { AnalyticsController } from '../src/admin/analytics/analytics.controller';
import { AnalyticsService } from '../src/admin/analytics/analytics.service';
import { PaymentsController as AdminPaymentsController } from '../src/admin/payment/payment.controller';
import { PaymentService as AdminPaymentService } from '../src/admin/payment/payment.service';
import { UsersController as AdminUsersController } from '../src/admin/users/users.controller';
import { UsersService as AdminUsersService } from '../src/admin/users/users.service';

describe('Backend API (e2e)', () => {
  let app: INestApplication;

  const appServiceMock = { getHello: jest.fn(() => 'Hello World!') };
  const authServiceMock = {
    register: jest.fn(async (dto) => ({ route: 'auth.signup', dto })),
    verifyRegistration: jest.fn(async (email, code) => ({ route: 'auth.verify', email, code })),
    login: jest.fn(async (dto) => ({ route: 'auth.login', dto })),
  };
  const usersServiceMock = {
    getProfile: jest.fn(async (userId) => ({ route: 'users.me', userId })),
    createTasker: jest.fn(async (userId, dto) => ({ route: 'users.tasker', userId, dto })),
    getTaskersByCategory: jest.fn(async (categoryId) => ({ route: 'users.byCategory', categoryId })),
  };
  const servicesServiceMock = {
    createService: jest.fn(async (userId, dto) => ({ route: 'services.create', userId, dto })),
    getAllServices: jest.fn(async (page, limit) => ({ route: 'services.list', page, limit })),
    getServicesByTasker: jest.fn(async (userId) => ({ route: 'services.tasker', userId })),
    updateService: jest.fn(async (serviceId, dto) => ({ route: 'services.update', serviceId, dto })),
    deactivateService: jest.fn(async (serviceId) => ({ route: 'services.deactivate', serviceId })),
    activateService: jest.fn(async (serviceId) => ({ route: 'services.activate', serviceId })),
  };
  const categoriesServiceMock = {
    createCategory: jest.fn(async (dto) => ({ route: 'categories.create', dto })),
    getAllCategories: jest.fn(async (page, limit) => ({ route: 'categories.list', page, limit })),
    getCategoryById: jest.fn(async (categoryId) => ({ route: 'categories.get', categoryId })),
    updateCategory: jest.fn(async (categoryId, dto) => ({ route: 'categories.update', categoryId, dto })),
    deleteCategory: jest.fn(async (categoryId) => ({ route: 'categories.delete', categoryId })),
  };
  const paymentServiceMock = {
    verifyPayment: jest.fn(async (transactionId) => ({ route: 'payments.verify', transactionId })),
    getPaymentById: jest.fn(async (id) => ({ route: 'payments.get', id })),
    getPaymentsByBooking: jest.fn(async (bookingId) => ({ route: 'payments.booking', bookingId })),
    handleWebhook: jest.fn(async (payload) => ({ route: 'payments.webhook', payload })),
    getMyPayments: jest.fn(async (userId) => ({ route: 'payments.history', userId })),
    getAllPayments: jest.fn(async () => ({ route: 'admin.payments.list' })),
  };
  const bookingsServiceMock = {
    getBookingsForUser: jest.fn(async (userId) => ({ route: 'bookings.me', userId })),
    getBookingsForTasker: jest.fn(async (taskerId) => ({ route: 'bookings.tasker.me', taskerId })),
    getCompletedBookingsForPayout: jest.fn(async (taskerId) => ({ route: 'bookings.tasker.payouts', taskerId })),
    updateStatus: jest.fn(async (taskerId, id, status) => ({ route: 'bookings.status', taskerId, id, status })),
    updateSchedule: jest.fn(async (userId, id, preferedDate) => ({ route: 'bookings.reschedule', userId, id, preferedDate })),
    initializePaymentForBooking: jest.fn(async (userId, id, paymentData) => ({ route: 'bookings.pay', userId, id, paymentData })),
    createReview: jest.fn(async (userId, id, dto) => ({ route: 'bookings.review', userId, id, dto })),
    getTaskerReviews: jest.fn(async (taskerId) => ({ route: 'bookings.reviews', taskerId })),
  };
  const requestServiceMock = {
    createRequest: jest.fn(async (userId, dto) => ({ route: 'requests.create', userId, dto })),
    createRequestFromService: jest.fn(async (userId, serviceId, dto) => ({ route: 'requests.fromService', userId, serviceId, dto })),
    inviteTaskers: jest.fn(async (userId, requestId, taskerIds) => ({ route: 'requests.invite', userId, requestId, taskerIds })),
    cancel: jest.fn(async (userId, requestId) => ({ route: 'requests.cancel', userId, requestId })),
    getOutgoingRequests: jest.fn(async (userId) => ({ route: 'requests.outgoing', userId })),
    getIncomingRequests: jest.fn(async (userId) => ({ route: 'requests.incoming', userId })),
    acceptInvitation: jest.fn(async (userId, invitationId) => ({ route: 'requests.accept', userId, invitationId })),
    rejectInvitation: jest.fn(async (taskerId, invitationId) => ({ route: 'requests.reject', taskerId, invitationId })),
  };
  const notificationsServiceMock = {
    registerDeviceToken: jest.fn(async (dto) => ({ route: 'notifications.token', dto })),
    getNotificationsForUser: jest.fn(async (userId) => ({ route: 'notifications.me', userId })),
    enqueueNotification: jest.fn(async (dto) => ({ route: 'notifications.send', dto })),
  };
  const disputesServiceMock = {
    createDispute: jest.fn(async (userId, dto) => ({ route: 'disputes.create', userId, dto })),
    getMyDisputes: jest.fn(async (userId) => ({ route: 'disputes.me', userId })),
    getAllDisputesForAdmin: jest.fn(async () => ({ route: 'disputes.admin.list' })),
    resolveDispute: jest.fn(async (adminId, id, dto) => ({ route: 'disputes.resolve', adminId, id, dto })),
  };
  const taskCompletionsServiceMock = {
    createTaskCompletion: jest.fn(async (userId, dto) => ({ route: 'taskCompletions.create', userId, dto })),
    updateStatus: jest.fn(async (userId, id, status) => ({ route: 'taskCompletions.status', userId, id, status })),
    getTaskCompletionsForUser: jest.fn(async (userId) => ({ route: 'taskCompletions.me', userId })),
    getTaskCompletionsForTasker: jest.fn(async (taskerId) => ({ route: 'taskCompletions.tasker', taskerId })),
  };
  const aiServiceMock = {
    semanticSearchTaskers: jest.fn(async (dto) => ({ route: 'ai.search', dto })),
    matchTaskersFromProfile: jest.fn(async (dto) => ({ route: 'ai.match', dto })),
    upsertTaskerProfile: jest.fn(async (userId, dto) => ({ route: 'ai.profile.upsert', userId, dto })),
  };
  const resumeServiceMock = {
    generateResumeForUser: jest.fn(async (userId) => ({ route: 'ai.resume.me', userId })),
    generateResumeForTasker: jest.fn(async (taskerId) => ({ route: 'ai.resume.tasker', taskerId })),
  };
  const analyticsServiceMock = {
    getOverview: jest.fn(async () => ({ route: 'admin.analytics.overview' })),
    getCurrentWeekMetrics: jest.fn(async () => ({ route: 'admin.analytics.weekly' })),
    getCurrentMonthMetrics: jest.fn(async () => ({ route: 'admin.analytics.monthly' })),
    getWeeklySeries: jest.fn(async (weeks) => ({ route: 'admin.analytics.weeklySeries', weeks })),
    getMonthlySeries: jest.fn(async (months) => ({ route: 'admin.analytics.monthlySeries', months })),
  };
  const adminUsersServiceMock = {
    getAllUsers: jest.fn(async () => ({ route: 'admin.users.list' })),
    getUserById: jest.fn(async (userId) => ({ route: 'admin.users.get', userId })),
    getAllTaskers: jest.fn(async () => ({ route: 'admin.taskers.list' })),
    getAllPendingTaskers: jest.fn(async () => ({ route: 'admin.taskers.pending' })),
    getTaskerById: jest.fn(async (taskerId) => ({ route: 'admin.taskers.get', taskerId })),
    verifyTasker: jest.fn(async (taskerId) => ({ route: 'admin.taskers.verify', taskerId })),
    rejectTasker: jest.fn(async (taskerId) => ({ route: 'admin.taskers.reject', taskerId })),
    suspendTasker: jest.fn(async (taskerId) => ({ route: 'admin.taskers.suspend', taskerId })),
    unsuspendTasker: jest.fn(async (taskerId) => ({ route: 'admin.taskers.unsuspend', taskerId })),
    updateTasker: jest.fn(async (taskerId, dto) => ({ route: 'admin.taskers.update', taskerId, dto })),
    backfillTaskerEmbeddings: jest.fn(async (dto) => ({ route: 'admin.taskers.backfill', dto })),
    getProfile: jest.fn(async (userId) => ({ route: 'admin.me', userId })),
  };

  const guardMock: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      const req = context.switchToHttp().getRequest();
      req.user = { userId: 'user-1', id: 'user-1', taskerId: 'tasker-1' };
      return true;
    },
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [
        AppController,
        AuthController,
        PublicUsersController,
        ServicesController,
        CategoriesController,
        PaymentsController,
        BookingsController,
        RequestController,
        NotificationsController,
        DisputesController,
        TaskCompletionsController,
        AiController,
        AnalyticsController,
        AdminPaymentsController,
        AdminUsersController,
      ],
      providers: [
        { provide: AppService, useValue: appServiceMock },
        { provide: AuthService, useValue: authServiceMock },
        { provide: PublicUsersService, useValue: usersServiceMock },
        { provide: ServicesService, useValue: servicesServiceMock },
        { provide: CategoriesService, useValue: categoriesServiceMock },
        { provide: PaymentService, useValue: paymentServiceMock },
        { provide: BookingsService, useValue: bookingsServiceMock },
        { provide: RequestService, useValue: requestServiceMock },
        { provide: NotificationsService, useValue: notificationsServiceMock },
        { provide: DisputesService, useValue: disputesServiceMock },
        { provide: TaskCompletionsService, useValue: taskCompletionsServiceMock },
        { provide: AiService, useValue: aiServiceMock },
        { provide: ResumeService, useValue: resumeServiceMock },
        { provide: AnalyticsService, useValue: analyticsServiceMock },
        { provide: AdminPaymentService, useValue: paymentServiceMock },
        { provide: AdminUsersService, useValue: adminUsersServiceMock },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(guardMock)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('covers all key backend routes', async () => {
    const server = app.getHttpServer();

    await request(server).get('/').expect(200, 'Hello World!');
    await request(server).post('/auth/signup').send({ email: 'a@b.com', password: 'x' }).expect(201);
    await request(server).post('/auth/verify-signup').send({ email: 'a@b.com', code: '123456' }).expect(201);
    await request(server).post('/auth/login').send({ email: 'a@b.com', password: 'x' }).expect(201);

    await request(server).get('/users/me').expect(200);
    await request(server).post('/users/tasker').send({ bio: 'pro' }).expect(201);
    await request(server).get('/users/taskers/category/cat-1').expect(200);

    await request(server).post('/services').send({ title: 'Fix sink' }).expect(201);
    await request(server).get('/services?page=2&limit=5').expect(200);
    await request(server).get('/services/tasker').expect(200);
    await request(server).patch('/services/srv-1').send({ title: 'Updated' }).expect(200);
    await request(server).patch('/services/srv-1/deactivate').expect(200);
    await request(server).patch('/services/srv-1/activate').expect(200);

    await request(server).post('/categories').send({ name: 'Plumbing' }).expect(201);
    await request(server).get('/categories?page=1&limit=20').expect(200);
    await request(server).get('/categories/cat-1').expect(200);
    await request(server).patch('/categories/cat-1').send({ name: 'Electrical' }).expect(200);
    await request(server).delete('/categories/cat-1').expect(200);

    await request(server).post('/payments/verify').send({ transactionId: 'txn-1' }).expect(201);
    await request(server).get('/payments/pay-1').expect(200);
    await request(server).get('/payments/booking/book-1').expect(200);
    await request(server).post('/payments/webhook').set('chapa-signature', 'sig-a').set('x-chapa-signature', 'sig-b').send({ event: 'charge.success' }).expect(200);
    await request(server).get('/payments/me/history').expect(200);

    await request(server).get('/bookings/me').expect(200);
    await request(server).get('/bookings/tasker/me').expect(200);
    await request(server).get('/bookings/tasker/me/payouts').expect(200);
    await request(server).patch('/bookings/book-1/status').send({ status: 'COMPLETED' }).expect(200);
    await request(server).patch('/bookings/book-1/reschedule').send({ preferedDate: '2026-04-25T09:00:00.000Z' }).expect(200);
    await request(server).post('/bookings/book-1/pay').send({ amount: 100 }).expect(201);
    await request(server).post('/bookings/book-1/review').send({ rating: 5, comment: 'Great service' }).expect(201);
    await request(server).get('/bookings/tasker/tasker-1/reviews').expect(200);

    await request(server).post('/requests').send({ note: 'Need cleaner' }).expect(201);
    await request(server).post('/requests/from-service/srv-1').send({ note: 'Book from service' }).expect(201);
    await request(server).post('/requests/req-1/invite-taskers/tasker-2').expect(201);
    await request(server).patch('/requests/req-1/cancel').expect(200);
    await request(server).get('/requests/outgoing').expect(200);
    await request(server).get('/requests/tasker/incoming').expect(200);
    await request(server).post('/requests/tasker/invitations/inv-1/accept').expect(201);
    await request(server).post('/requests/tasker/invitations/inv-1/reject').expect(201);

    await request(server).post('/notifications/device-tokens').send({ token: 'device-1', platform: 'android' }).expect(201);
    await request(server).get('/notifications/me').expect(200);
    await request(server).post('/notifications').send({ userId: 'user-1', title: 'T', body: 'B' }).expect(201);

    await request(server).post('/disputes').send({ bookingId: 'book-1', reason: 'Late' }).expect(201);
    await request(server).get('/disputes/me').expect(200);
    await request(server).get('/admin/disputes').expect(200);
    await request(server).patch('/admin/disputes/disp-1/resolve').send({ resolution: 'refund' }).expect(200);

    await request(server).post('/task-completions').send({ bookingId: 'book-1' }).expect(201);
    await request(server).patch('/task-completions/tc-1/status').send({ status: 'APPROVED' }).expect(200);
    await request(server).get('/task-completions/me').expect(200);
    await request(server).get('/task-completions/tasker/me').expect(200);

    await request(server).post('/ai/search-taskers').send({ query: 'plumber' }).expect(200);
    await request(server).post('/ai/match-taskers').send({ title: 'Fix lights' }).expect(201);
    await request(server).post('/ai/taskers/me/profile').send({ summary: 'Experienced tasker' }).expect(201);
    await request(server).get('/ai/resume/me').expect(200);
    await request(server).get('/ai/resume/tasker/tasker-1').expect(200);

    await request(server).get('/admin/analytics/overview').expect(200);
    await request(server).get('/admin/analytics/weekly').expect(200);
    await request(server).get('/admin/analytics/monthly').expect(200);
    await request(server).get('/admin/analytics/weekly/series?weeks=4').expect(200);
    await request(server).get('/admin/analytics/monthly/series?months=3').expect(200);

    await request(server).get('/admin/payments').expect(200);
    await request(server).get('/admin/payments/pay-1').expect(200);

    await request(server).get('/admin/users').expect(200);
    await request(server).get('/admin/user/user-1').expect(200);
    await request(server).get('/admin/taskers').expect(200);
    await request(server).get('/admin/taskers/pending').expect(200);
    await request(server).get('/admin/tasker/tasker-1').expect(200);
    await request(server).patch('/admin/tasker/tasker-1/verify').expect(200);
    await request(server).patch('/admin/tasker/tasker-1/reject').expect(200);
    await request(server).patch('/admin/tasker/tasker-1/suspend').expect(200);
    await request(server).patch('/admin/tasker/tasker-1/unsuspend').expect(200);
    await request(server).patch('/admin/tasker/tasker-1').send({ experienceYears: 7 }).expect(200);
    await request(server).post('/admin/taskers/embeddings/backfill').send({ batchSize: 50 }).expect(201);
    await request(server).get('/admin/me').expect(200);
  });
});