import { Global, Injectable, Logger, Module } from '@nestjs/common';
import nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger('Mail');

  // If SMTP_HOST is set (e.g. Mailtrap), send real email.
  // If not, print the email in the terminal, so you can still test without any account.
  private readonly transporter = process.env.SMTP_HOST
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT ?? 2525),
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      })
    : null;

  async send(to: string, subject: string, text: string) {
    if (!this.transporter) {
      this.logger.log(`\n--- EMAIL (not sent, SMTP_HOST is empty) ---\nTo: ${to}\nSubject: ${subject}\n\n${text}\n---`);
      return;
    }
    await this.transporter.sendMail({
      from: process.env.MAIL_FROM ?? 'no-reply@demo.com',
      to,
      subject,
      text,
    });
  }
}

@Global()
@Module({ providers: [MailService], exports: [MailService] })
export class MailModule {}