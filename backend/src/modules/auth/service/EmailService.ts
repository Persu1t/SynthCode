import { inject, injectable } from "inversify";
import { createTransport, Transporter } from "nodemailer";
import { ConfigService } from "../../../config/app.js";
import { IEmailService } from "../interfaces/IEmailService.js";
import { GLOBAL_TYPES } from "../../../types.js";

const GOOGLE_PORT = 587;

@injectable()
export class EmailService implements IEmailService {
  private readonly sender: string;
  private readonly transporter: Transporter;
  constructor(
    @inject(GLOBAL_TYPES.configService)
    configService: ConfigService,
  ) {
    this.sender = configService.sender;
    if (!this.sender) {
      console.warn("Sender not set can not send emails...");
    }
    this.transporter = createTransport({
      host: configService.host,
      port: GOOGLE_PORT,
      secure: false,
      auth: {
        user: configService.sender,
        pass: configService.pass,
      },
    });
  }

  async sendMail(
    email: string,
    subject: string,
    body: string,
    html?: string,
  ): Promise<void> {
    await this.transporter.sendMail({
      from: `SynthCode <${this.sender}>`,
      to: email,
      subject,
      text: body,
      ...(html && { html }),
    });
  }
}
