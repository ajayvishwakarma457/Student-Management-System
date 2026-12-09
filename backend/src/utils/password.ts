import bcrypt from 'bcrypt';

const SALT_ROUNDS = 12;

export const hashPassword = async (
  password: string
): Promise<string> => {
  if (
    password.length === 0 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw new Error('Invalid password length');
  }

  return bcrypt.hash(password, SALT_ROUNDS);
};

export const comparePassword = async (
  password: string,
  hashedPassword: string
): Promise<boolean> => {
  if (
    password.length === 0 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    return false;
  }

  return bcrypt.compare(password, hashedPassword);
};