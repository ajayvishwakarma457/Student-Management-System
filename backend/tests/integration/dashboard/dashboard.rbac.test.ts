
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import type { Express } from 'express';

import request from 'supertest';
import mongoose from 'mongoose';

import {
  MongoMemoryServer,
} from 'mongodb-memory-server';

import {
  UserRole,
} from '../../../src/constants/roles.js';

const ENDPOINT = '/api/v1/dashboard';

let mongoServer: MongoMemoryServer | undefined;
let app: Express;

let dashboardService: typeof import(
  '../../../src/modules/dashboard/dashboard.service.js'
).dashboardService;

let adminToken: string;
let teacherToken: string;
let studentToken: string;
let inactiveUserToken: string;
let outdatedToken: string;
let missingUserToken: string;
let refreshToken: string;
let mismatchedRoleToken: string;

describe('Dashboard Authentication and RBAC', () => {
  beforeAll(async () => {
    // Prevent accidental use of an existing database.
    if (mongoose.connection.readyState !== 0) {
      throw new Error(
        'Unexpected existing MongoDB connection'
      );
    }

    mongoServer = await MongoMemoryServer.create();

    const mongoUri = mongoServer.getUri(
      'sms_dashboard_rbac_test'
    );

    // Override environment variables before importing
    // the application and JWT utilities.
    vi.stubEnv('NODE_ENV', 'test');

    vi.stubEnv('MONGODB_URI', mongoUri);

    vi.stubEnv(
      'JWT_SECRET',
      'dashboard-test-access-secret-not-for-production'
    );

    vi.stubEnv(
      'JWT_REFRESH_SECRET',
      'dashboard-test-refresh-secret-not-for-production'
    );

    vi.stubEnv('JWT_EXPIRES_IN', '15m');
    vi.stubEnv('JWT_REFRESH_EXPIRES_IN', '7d');

    vi.stubEnv(
      'JWT_SESSION_MAX_AGE_SECONDS',
      '86400'
    );

    vi.stubEnv(
      'CORS_ORIGIN',
      'http://localhost:5173'
    );

    vi.stubEnv('LOG_LEVEL', 'silent');

    vi.stubEnv('RATE_LIMIT_GLOBAL_MAX', '300');
    vi.stubEnv('RATE_LIMIT_GLOBAL_WINDOW_MS', '60000');

    // Connect only to the temporary test database.
    await mongoose.connect(mongoUri);

    // Import the real application after setting the
    // isolated environment configuration.
    const appModule = await import(
      '../../../src/app.js'
    );

    app = appModule.default;

    const { User } = await import(
      '../../../src/modules/users/user.model.js'
    );

    const {
      generateAccessToken,
      generateRefreshToken,
      newSessionDeadline,
    } = await import(
      '../../../src/utils/jwt.js'
    );

    const { hashPassword } = await import(
      '../../../src/utils/password.js'
    );

    const serviceModule = await import(
      '../../../src/modules/dashboard/dashboard.service.js'
    );

    dashboardService =
      serviceModule.dashboardService;

    // Observe service invocation without mocking
    // its actual implementation.
    vi.spyOn(
      dashboardService,
      'getAdminDashboard'
    );

    // Disable background audit writes in this suite only.
    const { auditLogService } = await import(
      '../../../src/modules/audit-logs/audit-log.service.js'
    );

    vi.spyOn(
      auditLogService,
      'recordBestEffort'
    ).mockResolvedValue(true);

    const password = await hashPassword(
      'Dashboard-Test-Password-123!'
    );

    // Admin fixture
    const admin = await User.create({
      name: 'Test Administrator',
      email: 'admin@example.test',
      password,
      role: UserRole.ADMIN,
      isActive: true,
      tokenVersion: 0,
    });

    // Teacher fixture
    const teacher = await User.create({
      name: 'Test Teacher',
      email: 'teacher@example.test',
      password,
      role: UserRole.TEACHER,
      isActive: true,
      tokenVersion: 0,
    });

    // Student fixture
    const student = await User.create({
      name: 'Test Student',
      email: 'student@example.test',
      password,
      role: UserRole.STUDENT,
      isActive: true,
      tokenVersion: 0,
    });

    // Inactive account fixture
    const inactiveUser = await User.create({
      name: 'Inactive Administrator',
      email: 'inactive@example.test',
      password,
      role: UserRole.ADMIN,
      isActive: false,
      tokenVersion: 0,
    });

    const sessionExp = newSessionDeadline();

    adminToken = generateAccessToken(
      admin._id.toString(),
      UserRole.ADMIN,
      0,
      sessionExp
    );

    teacherToken = generateAccessToken(
      teacher._id.toString(),
      UserRole.TEACHER,
      0,
      sessionExp
    );

    studentToken = generateAccessToken(
      student._id.toString(),
      UserRole.STUDENT,
      0,
      sessionExp
    );

    inactiveUserToken = generateAccessToken(
      inactiveUser._id.toString(),
      UserRole.ADMIN,
      0,
      sessionExp
    );

    // Token version does not match database version.
    outdatedToken = generateAccessToken(
      admin._id.toString(),
      UserRole.ADMIN,
      1,
      sessionExp
    );

    // Token belongs to a nonexistent account.
    missingUserToken = generateAccessToken(
      new mongoose.Types.ObjectId().toString(),
      UserRole.ADMIN,
      0,
      sessionExp
    );

    // A refresh token cannot authorize API access.
    refreshToken = generateRefreshToken(
      admin._id.toString(),
      0,
      sessionExp
    );

    // Verify that the database role is authoritative.
    mismatchedRoleToken = generateAccessToken(
      teacher._id.toString(),
      UserRole.ADMIN,
      0,
      sessionExp
    );
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  // 1. Admin access
  it('should allow an authenticated administrator', async () => {
    const response = await request(app)
      .get(ENDPOINT)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    expect(response.body.data.summary).toBeDefined();

    expect(
      response.body.data.monthlyEnrollments
    ).toHaveLength(12);

    expect(
      response.body.data.summary.attendanceRate
    ).toBeNull();

    expect(response.headers['cache-control'])
      .toBe('no-store');

    expect(dashboardService.getAdminDashboard)
      .toHaveBeenCalledTimes(1);
  });

  // 2. Missing access token
  it('should reject unauthenticated requests', async () => {
    const response =
      await request(app).get(ENDPOINT);

    expect(response.status).toBe(401);

    expect(response.body.success).toBe(false);

    expect(dashboardService.getAdminDashboard)
      .not.toHaveBeenCalled();
  });

  // 3. Malformed authorization header
  it('should reject an invalid authorization scheme', async () => {
    const response = await request(app)
      .get(ENDPOINT)
      .set('Authorization', `Basic ${adminToken}`);

    expect(response.status).toBe(401);

    expect(dashboardService.getAdminDashboard)
      .not.toHaveBeenCalled();
  });

  // 4. Invalid access token
  it('should reject invalid access tokens', async () => {
    const response = await request(app)
      .get(ENDPOINT)
      .set('Authorization', 'Bearer invalid-token');

    expect(response.status).toBe(401);

    expect(dashboardService.getAdminDashboard)
      .not.toHaveBeenCalled();
  });

  // 5. Teacher access
  it('should deny teacher access to the Admin Dashboard', async () => {
    const response = await request(app)
      .get(ENDPOINT)
      .set('Authorization', `Bearer ${teacherToken}`);

    expect(response.status).toBe(403);
    expect(response.body.success).toBe(false);
    expect(response.body.data).toBeUndefined();

    expect(dashboardService.getAdminDashboard)
      .not.toHaveBeenCalled();
  });

  // 6. Student access
  it('should deny student access to the Admin Dashboard', async () => {
    const response = await request(app)
      .get(ENDPOINT)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(response.status).toBe(403);
    expect(response.body.success).toBe(false);
    expect(response.body.data).toBeUndefined();

    expect(dashboardService.getAdminDashboard)
      .not.toHaveBeenCalled();
  });

  // 7. Inactive administrator
  it('should deny inactive accounts', async () => {
    const response = await request(app)
      .get(ENDPOINT)
      .set(
        'Authorization',
        `Bearer ${inactiveUserToken}`
      );

    expect(response.status).toBe(403);

    expect(response.body.message)
      .toBe('Account is inactive');

    expect(dashboardService.getAdminDashboard)
      .not.toHaveBeenCalled();
  });

  // 8. Invalidated session
  it('should reject a mismatched token version', async () => {
    const response = await request(app)
      .get(ENDPOINT)
      .set(
        'Authorization',
        `Bearer ${outdatedToken}`
      );

    expect(response.status).toBe(401);

    expect(response.body.message)
      .toBe('Session has been invalidated');

    expect(dashboardService.getAdminDashboard)
      .not.toHaveBeenCalled();
  });

  // 9. Nonexistent account
  it('should reject tokens for nonexistent users', async () => {
    const response = await request(app)
      .get(ENDPOINT)
      .set(
        'Authorization',
        `Bearer ${missingUserToken}`
      );

    expect(response.status).toBe(401);

    expect(response.body.message)
      .toBe('User no longer exists');

    expect(dashboardService.getAdminDashboard)
      .not.toHaveBeenCalled();
  });

  // 10. Refresh token misuse
  it('should reject refresh tokens as access tokens', async () => {
    const response = await request(app)
      .get(ENDPOINT)
      .set(
        'Authorization',
        `Bearer ${refreshToken}`
      );

    expect(response.status).toBe(401);

    expect(dashboardService.getAdminDashboard)
      .not.toHaveBeenCalled();
  });

  // 11. Database role verification
  it('should enforce the actual database role', async () => {
    const response = await request(app)
      .get(ENDPOINT)
      .set(
        'Authorization',
        `Bearer ${mismatchedRoleToken}`
      );

    expect(response.status).toBe(403);

    expect(dashboardService.getAdminDashboard)
      .not.toHaveBeenCalled();
  });

  // 12. Authenticated request validation
  it('should reject invalid queries from authenticated administrators', async () => {
    const response = await request(app)
      .get(`${ENDPOINT}?limit=10`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(400);

    expect(dashboardService.getAdminDashboard)
      .not.toHaveBeenCalled();
  });

  afterAll(async () => {
    vi.restoreAllMocks();

    try {
      if (mongoServer) {
        try {
          await mongoose.disconnect();
        } finally {
          await mongoServer.stop();
        }
      }
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
