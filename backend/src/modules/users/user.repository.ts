import type { ClientSession, FilterQuery } from 'mongoose';

import { User } from './user.model.js';

import { UserRole } from '../../constants/roles.js';

import type { IUser } from './user.types.js';

import type {
  CreateUserInput,
  UpdateUserInput,
  UserQueryInput,
} from './user.validation.js';

// Repository receives an already hashed password
type CreateUserData = Omit<CreateUserInput, 'password'> & {
  password: string;
};

// Explicitly select safe user fields
const publicUserFields =
  '_id name email role isActive createdAt updatedAt';

// Escape special regular expression characters
const escapeRegex = (value: string): string => {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    '\\$&'
  );
};

export const userRepository = {
  // Create user
  async create(data: CreateUserData, session?: ClientSession) {
    const user = new User({ name: data.name, email: data.email, password: data.password, role: data.role });
    await user.save({ session });

    // Never return the password hash
    return {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  },

  // Get all users with filtering and pagination
  async findAll(query: UserQueryInput) {
    const {
      page,
      limit,
      search,
      role,
      isActive,
      sortBy,
      sortOrder,
    } = query;

    const filter: FilterQuery<IUser> = {};

    if (role) {
      filter.role = role;
    }

    if (isActive !== undefined) {
      filter.isActive = isActive;
    }

    if (search) {
      const searchRegex = new RegExp(
        escapeRegex(search),
        'i'
      );

      filter.$or = [
        { name: searchRegex },
        { email: searchRegex },
      ];
    }

    const direction = sortOrder === 'asc' ? 1 : -1;

    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      User.find(filter)
        .select(publicUserFields)
        .sort({
          [sortBy]: direction,
          _id: direction,
        })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),

      User.countDocuments(filter).exec(),
    ]);

    return {
      users,

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    };
  },

  // Get user by ID
  async findById(id: string, session?: ClientSession) {
    return User.findById(id)
      .session(session ?? null)
      .select(publicUserFields)
      .lean()
      .exec();
  },

  // Get user by email
  async findByEmail(email: string, session?: ClientSession) {
    return User.findOne({
      email: email.trim().toLowerCase(),
    })
      .session(session ?? null)
      .select(publicUserFields)
      .lean()
      .exec();
  },

  // Get user with password hash for authentication
  async findByEmailWithPassword(email: string) {
    return User.findOne({
      email: email.trim().toLowerCase(),
    })
      .select('+password')
      .lean()
      .exec();
  },

  // Get user with password hash for password change
  async findByIdWithPassword(id: string) {
    return User.findById(id)
      .select('+password +tokenVersion')
      .lean()
      .exec();
  },

  // Update user name and email
  async updateById(
    id: string,
    data: UpdateUserInput,
    session?: ClientSession
  ) {
    return User.findByIdAndUpdate(
      id,
      {
        $set: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.email !== undefined ? { email: data.email } : {}),
        },
      },
      {
        new: true,
        runValidators: true,
        session,
      }
    )
      .select(publicUserFields)
      .lean()
      .exec();
  },

  // Activate or deactivate user
  async updateStatus(
    id: string,
    isActive: boolean,
    session?: ClientSession
  ) {
    return User.findByIdAndUpdate(
      id,
      {
        $set: { isActive },
        ...(!isActive ? { $inc: { tokenVersion: 1 } } : {}),
      },
      {
        new: true,
        runValidators: true,
        session,
      }
    )
      .select(publicUserFields)
      .lean()
      .exec();
  },

  // Update hashed password
  async updatePassword(
    id: string,
    hashedPassword: string,
    session?: ClientSession
  ) {
    return User.findByIdAndUpdate(
      id,
      {
        $set: {
          password: hashedPassword,
        },
        $inc: { tokenVersion: 1 },
      },
      {
        new: true,
        runValidators: true,
        session,
      }
    )
      .select(publicUserFields)
      .lean()
      .exec();
  },

  // Compare-and-set password change; do not overwrite concurrent updates.
  async changePasswordIfCurrent(
    id: string,
    expectedHash: string,
    expectedVersion: number,
    hashedPassword: string,
    session: ClientSession
  ) {
    return User.findOneAndUpdate(
      { _id: id, isActive: true, password: expectedHash, tokenVersion: expectedVersion },
      { $set: { password: hashedPassword }, $inc: { tokenVersion: 1 } },
      { new: true, runValidators: true, session }
    ).select(publicUserFields).lean().exec();
  },

  // Invalidate sessions only if the authenticated version is still current.
  async incrementTokenVersionIfCurrent(
    id: string,
    expectedVersion: number,
    session: ClientSession
  ) {
    return User.findOneAndUpdate(
      { _id: id, isActive: true, tokenVersion: expectedVersion },
      { $inc: { tokenVersion: 1 } },
      { new: true, runValidators: true, session }
    ).select(publicUserFields).lean().exec();
  },

  // Delete user
  async deleteById(id: string, session?: ClientSession) {
    return User.findByIdAndDelete(id).session(session ?? null)
      .select(publicUserFields)
      .lean()
      .exec();
  },

  // Check whether user exists
  async existsById(id: string): Promise<boolean> {
    const user = await User.exists({
      _id: id,
    });

    return Boolean(user);
  },

  // Count active administrators
  async countActiveAdmins(session?: ClientSession): Promise<number> {
    return User.countDocuments({
      role: UserRole.ADMIN,
      isActive: true,
    }).session(session ?? null).exec();
  },
};
