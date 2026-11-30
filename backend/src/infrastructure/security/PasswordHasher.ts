import bcrypt from 'bcrypt';

export class PasswordHasher {
  private static readonly COST = 12;

  async hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, PasswordHasher.COST);
  }

  async verify(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }
}
