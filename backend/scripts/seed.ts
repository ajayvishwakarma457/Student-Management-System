import { z } from 'zod';

import { connectDB, disconnectDB } from '../src/config/database.js';
import { User } from '../src/modules/users/user.model.js';
import { userService } from '../src/modules/users/user.service.js';
import { UserRole } from '../src/constants/roles.js';

const seedSchema = z.object({
  SEED_ADMIN_NAME: z.string().trim().min(2).max(100),
  SEED_ADMIN_EMAIL: z.string().trim().toLowerCase().email().max(254),
  SEED_ADMIN_PASSWORD: z.string().min(12).refine(
    (value) => Buffer.byteLength(value, 'utf8') <= 72
  ),
});

async function seedAdmin(): Promise<void> {
  try {
    await connectDB();

    const activeAdmin = await User.exists({
      role: UserRole.ADMIN,
      isActive: true,
    }).exec();

    if (activeAdmin) {
      console.info('Active administrator already exists. Seed skipped.');
      return;
    }

    const result = seedSchema.safeParse(process.env);
    if (!result.success) {
      throw new Error('Missing or invalid seed administrator configuration');
    }

    const { SEED_ADMIN_NAME, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = result.data;

    if (await User.exists({ email: SEED_ADMIN_EMAIL }).exec()) {
      throw new Error('Seed email already exists. No account was modified.');
    }

    await userService.createUser({
      name: SEED_ADMIN_NAME,
      email: SEED_ADMIN_EMAIL,
      password: SEED_ADMIN_PASSWORD,
      role: UserRole.ADMIN,
    });

    console.info('Administrator created successfully.');
  } finally {
    await disconnectDB();
  }
}

seedAdmin().catch(() => {
  console.error('Administrator seed failed. Check database and seed configuration.');
  process.exitCode = 1;
});
