import type { ContainerModule } from 'inversify';
import { sharedContainerModule } from '../../container.js';
import { TemplateController } from './controllers/TemplatesController.js';
import { templateContainerModule } from './container.js';

// Export names that loadAppModules() looks for.
export const templatesModuleControllers: Function[] = [TemplateController];
export const templatesModuleValidators: Function[] = [];
export const templatesContainerModules: ContainerModule[] = [
  templateContainerModule,
  sharedContainerModule,
];

export * from './controllers/TemplatesController.js';
export * from './services/TemplateService.js';
export * from './interfaces/ITemplateService.js';
export * from './types.js';