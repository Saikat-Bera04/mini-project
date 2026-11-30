import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import type { Readable } from 'node:stream';
import type { IStorageProvider } from './IStorageProvider';

export class LocalStorageProvider implements IStorageProvider {
  private readonly baseDir: string;

  constructor(uploadDir: string) {
    this.baseDir = path.resolve(uploadDir);
  }

  private resolveSafePath(key: string): string {
    const cleaned = key.replace(/^\/+/, '');
    const fullPath = path.resolve(this.baseDir, cleaned);
    if (!fullPath.startsWith(this.baseDir + path.sep) && fullPath !== this.baseDir) {
      throw new Error('Invalid storage key');
    }
    return fullPath;
  }

  async save(key: string, buffer: Buffer): Promise<void> {
    const target = this.resolveSafePath(key);
    await fsPromises.mkdir(path.dirname(target), { recursive: true });
    await fsPromises.writeFile(target, buffer);
  }

  readStream(key: string): Readable {
    const target = this.resolveSafePath(key);
    return fs.createReadStream(target);
  }

  async delete(key: string): Promise<void> {
    const target = this.resolveSafePath(key);
    await fsPromises.rm(target, { force: true });
  }

  async exists(key: string): Promise<boolean> {
    const target = this.resolveSafePath(key);
    try {
      await fsPromises.access(target);
      return true;
    } catch {
      return false;
    }
  }
}
