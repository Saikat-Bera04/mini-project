import nodemailer, { type Transporter } from 'nodemailer';
import type { IMailer, MailMessage } from './IMailer';

export class SmtpMailer implements IMailer {
  private readonly transporter: Transporter;

  constructor(smtpUrl: string) {
    this.transporter = nodemailer.createTransport(smtpUrl);
  }

  async send(message: MailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: 'Campus Portal <no-reply@campus.local>',
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  }
}
