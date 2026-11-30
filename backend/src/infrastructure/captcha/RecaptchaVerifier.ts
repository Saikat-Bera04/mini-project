import type pino from 'pino';

export class RecaptchaVerifier {
  constructor(
    private readonly secretKey: string,
    private readonly logger: pino.Logger,
  ) {}

  get isEnabled(): boolean {
    return this.secretKey.trim().length > 0;
  }

  async verify(token?: string, remoteIp?: string): Promise<boolean> {
    if (!this.isEnabled) {
      return true;
    }
    if (!token) {
      return false;
    }

    try {
      const body = new URLSearchParams({
        secret: this.secretKey,
        response: token,
        ...(remoteIp ? { remoteip: remoteIp } : {}),
      });
      const response = await fetch('https://www.google.com/recaptcha/api/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
      if (!response.ok) return false;
      const data = (await response.json()) as { success?: boolean };
      return Boolean(data.success);
    } catch (err) {
      this.logger.warn({ err }, 'reCAPTCHA verification failed');
      return false;
    }
  }
}
