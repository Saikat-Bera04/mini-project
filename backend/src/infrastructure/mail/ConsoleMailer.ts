import type pino from 'pino';
import type { IMailer, MailMessage } from './IMailer';

export class ConsoleMailer implements IMailer {
  constructor(private readonly logger: pino.Logger) {}

  async send(message: MailMessage): Promise<void> {
    this.logger.info(
      {
        mail: {
          to: message.to,
          subject: message.subject,
          text: message.text,
        },
      },
      'ConsoleMailer dispatched email',
    );
  }
}
