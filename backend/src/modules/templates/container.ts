import { ContainerModule } from 'inversify';
import { TEMPLATE_TYPES } from './types.js';
import { TemplateController } from './controllers/TemplatesController.js';
import { TemplateService } from './services/TemplateService.js';

export const templateContainerModule = new ContainerModule(options => {
  options.bind(TEMPLATE_TYPES.TemplateService).to(TemplateService).inSingletonScope();
  options.bind(TemplateController).toSelf().inSingletonScope();
});