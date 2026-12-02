import type { ContainerModule } from 'inversify';
import { sharedContainerModule } from '../../container.js';
import { WorkspacesController } from './controllers/WorkspacesController.js';
import { workspacesContainerModule } from './container.js';

export const workspacesModuleControllers: Function[] = [WorkspacesController];
export const workspacesModuleValidators: Function[] = [];
export const workspacesContainerModules: ContainerModule[] = [
  workspacesContainerModule,
  sharedContainerModule,
];

export * from './controllers/WorkspacesController.js';
export * from './services/WorkspacesServices.js';
export * from './interfaces/IWorkspaces.js';
export * from './types.js';