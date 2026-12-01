import { ContainerModule } from 'inversify';
import { AUTH_TYPES } from './types.js';
import { AuthService } from './service/AuthService.js';
import { AuthController } from './controller/AuthController.js';
import { AuthMiddleware } from './middleware/AuthMiddleware.js';
import { EmailService } from './service/EmailService.js';

export const authContainerModule = new ContainerModule(options => {
  options.bind(AUTH_TYPES.AuthService).to(AuthService).inSingletonScope();
  options.bind(AUTH_TYPES.EmailService).to(EmailService).inSingletonScope();
  options.bind(AuthController).toSelf().inSingletonScope();
  options.bind(AuthMiddleware).toSelf().inSingletonScope();
});
