/** Dependency-injection tokens shared by every module. */
export const GLOBAL_TYPES = {
  Database: Symbol.for('Database'),
  AppConfig: Symbol.for('AppConfig'),
  dbUri: Symbol.for('dbUri'),
  dbName: Symbol.for('dbName'),
  UserRepository: Symbol.for('UserRepository'),
  AuthRepository: Symbol.for('AuthRepository'),
  WorkspaceRepository: Symbol.for('WorkspaceRepository'),
  // Added by AI: WorkspaceFileRepository and UploadConfig DI tokens
  WorkspaceFileRepository: Symbol.for('WorkspaceFileRepository'),
  UploadConfig: Symbol.for('UploadConfig'),
  configService: Symbol.for('configService'),
};
