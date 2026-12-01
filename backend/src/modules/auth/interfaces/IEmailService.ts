export interface IEmailService {
  sendMail(
    email: string,
    subject: string,
    body: string,
    html?: string,
  ): Promise<void>;
}
