// Added by AI: InversifyJS container module for GitHub integration
import { ContainerModule } from "inversify";
import { GITHUB_TYPES } from "./types.js";
import { GithubService } from "./services/GithubService.js";
import { GithubController } from "./controllers/GithubController.js";

export const githubContainerModule = new ContainerModule((options) => {
  options.bind(GITHUB_TYPES.GithubService).to(GithubService).inSingletonScope();
  options.bind(GithubController).toSelf().inSingletonScope();
});
