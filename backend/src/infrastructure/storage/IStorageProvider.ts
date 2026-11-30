import type { Readable } from 'node:stream';

export interface IStorageProvider {
  save(key: string, buffer: Buffer): Promise<void>;
  readStream(key: string): Readable;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
}
