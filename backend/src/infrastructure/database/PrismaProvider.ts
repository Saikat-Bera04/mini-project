import { neonConfig } from '@neondatabase/serverless';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '@prisma/client';
import ws from 'ws';

export class PrismaProvider {
  readonly client: PrismaClient;

  constructor(databaseUrl: string = process.env.DATABASE_URL || '') {
    if (databaseUrl.includes('.neon.tech')) {
      neonConfig.webSocketConstructor = ws;
      neonConfig.poolQueryViaFetch = true;
      const adapter = new PrismaNeon({ connectionString: databaseUrl });
      this.client = new PrismaClient({ adapter });
    } else {
      this.client = new PrismaClient();
    }
  }

  async connect(): Promise<void> {
    await this.client.$connect();
  }

  async disconnect(): Promise<void> {
    await this.client.$disconnect();
  }
}
