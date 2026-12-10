// Added by AI: Auto-loaded exports for loadAppModules()
import type { ContainerModule } from "inversify";
import { GithubController } from "./controllers/GithubController.js";
import { githubContainerModule } from "./container.js";

export const githubModuleControllers: Function[] = [GithubController];
export const githubModuleValidators: Function[] = [];
export const githubContainerModules: ContainerModule[] = [githubContainerModule];

export * from "./controllers/GithubController.js";
export * from "./services/GithubService.js";
export * from "./interfaces/IGithubService.js";
export * from "./types.js";
