import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  PORT: z.coerce.number().int().positive().default(4000),
  FRONTEND_URL: z.string().url().default('http://localhost:3000'),
  AUTH_SECRET: z.string().min(16, 'AUTH_SECRET must be at least 16 characters'),
  REFRESH_SECRET: z.string().min(16, 'REFRESH_SECRET must be at least 16 characters'),
  RAZORPAY_KEY_ID: z.string().default('rzp_test_demo123456'),
  RAZORPAY_KEY_SECRET: z.string().default('demo_razorpay_secret_key_123'),
  RAZORPAY_WEBHOOK_SECRET: z.string().default('demo_razorpay_webhook_secret_123'),
  RECAPTCHA_SECRET_KEY: z.string().optional().default(''),
  SMTP_URL: z.string().optional().default(''),
  UPLOAD_DIR: z.string().default('./uploads'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().optional().default('gemini-2.5-flash'),
});

export type EnvConfig = z.infer<typeof envSchema>;

export class Env {
  private readonly config: EnvConfig;

  constructor(source: NodeJS.ProcessEnv = process.env) {
    const parsed = envSchema.safeParse(source);
    if (!parsed.success) {
      const formatted = parsed.error.flatten().fieldErrors;
      throw new Error(`Invalid environment configuration: ${JSON.stringify(formatted)}`);
    }
    this.config = parsed.data;
  }

  get nodeEnv(): EnvConfig['NODE_ENV'] {
    return this.config.NODE_ENV;
  }

  get isProduction(): boolean {
    return this.config.NODE_ENV === 'production';
  }

  get databaseUrl(): string {
    return this.config.DATABASE_URL;
  }

  get port(): number {
    return this.config.PORT;
  }

  get frontendUrl(): string {
    return this.config.FRONTEND_URL;
  }

  get authSecret(): string {
    return this.config.AUTH_SECRET;
  }

  get refreshSecret(): string {
    return this.config.REFRESH_SECRET;
  }

  get razorpayKeyId(): string {
    return this.config.RAZORPAY_KEY_ID;
  }

  get razorpayKeySecret(): string {
    return this.config.RAZORPAY_KEY_SECRET;
  }

  get razorpayWebhookSecret(): string {
    return this.config.RAZORPAY_WEBHOOK_SECRET;
  }

  get recaptchaSecretKey(): string {
    return this.config.RECAPTCHA_SECRET_KEY;
  }

  get smtpUrl(): string {
    return this.config.SMTP_URL;
  }

  get uploadDir(): string {
    return this.config.UPLOAD_DIR;
  }

  get geminiApiKey(): string {
    return this.config.GEMINI_API_KEY;
  }

  get geminiModel(): string {
    return this.config.GEMINI_MODEL || 'gemini-2.5-flash';
  }
}
