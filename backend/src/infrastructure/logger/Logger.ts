import pino from 'pino';

export class Logger {
  readonly instance: pino.Logger;

  constructor(isProduction: boolean) {
    this.instance = pino({
      level: isProduction ? 'info' : 'debug',
      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers.cookie',
          'req.body.password',
          'req.body.currentPassword',
          'req.body.newPassword',
          'req.body.razorpay_signature',
          'password',
          'passwordHash',
          'token',
        ],
        censor: '[REDACTED]',
      },
    });
  }
}
