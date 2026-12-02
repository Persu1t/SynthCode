import { ContainerModule } from 'inversify';
import { appConfig, configService, uploadConfig } from './config/index.js';
import { dbConfig } from './config/db.js';
import { GLOBAL_TYPES } from './types.js';
import { HttpErrorHandler, MongoDatabase } from './shared/index.js';
import { UserRepository } from './shared/database/providers/mongo/repositories/UserRepository.js';
import { AuthRepository } from './shared/database/providers/mongo/repositories/AuthRepository.js';
import { WorkspaceRepository } from './shared/database/providers/mongo/repositories/WorkspaceRepository.js';
// Added by AI: WorkspaceFileRepository binding
import { WorkspaceFileRepository } from './shared/database/providers/mongo/repositories/WorkspaceFileRepository.js';

/** Bindings that every module can rely on. */
export const sharedContainerModule = new ContainerModule(options => {
  options.bind(GLOBAL_TYPES.dbUri).toConstantValue(dbConfig.dbUri);
  options.bind(GLOBAL_TYPES.dbName).toConstantValue(dbConfig.dbName);
  options.bind(GLOBAL_TYPES.AppConfig).toConstantValue(appConfig);
  options.bind(GLOBAL_TYPES.configService).toConstantValue(configService);
  // Added by AI: Bind uploadConfig
  options.bind(GLOBAL_TYPES.UploadConfig).toConstantValue(uploadConfig);
  options.bind(HttpErrorHandler).toSelf().inSingletonScope();
  options.bind(GLOBAL_TYPES.Database).to(MongoDatabase).inSingletonScope();
  options.bind(GLOBAL_TYPES.UserRepository).to(UserRepository).inSingletonScope();
  options.bind(GLOBAL_TYPES.AuthRepository).to(AuthRepository).inSingletonScope();
  options.bind(GLOBAL_TYPES.WorkspaceRepository).to(WorkspaceRepository).inSingletonScope();
  // Added by AI: Bind WorkspaceFileRepository
  options.bind(GLOBAL_TYPES.WorkspaceFileRepository).to(WorkspaceFileRepository).inSingletonScope();
});
