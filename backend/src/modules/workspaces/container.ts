import { ContainerModule } from "inversify";
import { WORKSPACE_TYPES } from "./types.js";
import { WorkspacesService } from "./services/WorkspacesServices.js";
import { WorkspacesController } from "./controllers/WorkspacesController.js";


export const workspacesContainerModule = new ContainerModule((options) => {
  options.bind(WORKSPACE_TYPES.workspaceService).to(WorkspacesService).inSingletonScope();
  options.bind(WorkspacesController).toSelf().inSingletonScope();
});