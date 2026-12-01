import { injectable } from "inversify";
import { JsonController, UseBefore } from "routing-controllers";
import { AuthMiddleware } from "../../auth/middleware/AuthMiddleware.js";

@injectable()
@JsonController("/workspaces")
@UseBefore(AuthMiddleware)
export class WorkspacesController {}