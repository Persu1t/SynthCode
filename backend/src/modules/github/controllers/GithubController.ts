// Added by AI: Complete GitHub REST controller with 1-click OAuth + repo/branch/push endpoints
import type { Response } from "express";
import { inject, injectable } from "inversify";
import {
  BadRequestError,
  Body,
  Get,
  JsonController,
  Param,
  Post,
  QueryParam,
  Req,
  Res,
  UseBefore,
} from "routing-controllers";
import { OpenAPI } from "routing-controllers-openapi";
import {
  AuthMiddleware,
  type AuthenticatedRequest,
} from "../../auth/middleware/AuthMiddleware.js";
import { GITHUB_TYPES } from "../types.js";
import type { IGithubService } from "../interfaces/IGithubService.js";
import {
  ConnectGithubDto,
  CreateBranchDto,
  CreateGithubRepoDto,
  PushChangesDto,
} from "../classes/validators/GithubValidators.js";

@OpenAPI({
  tags: ["GitHub"],
  description: "1-click GitHub OAuth, browse repositories, import into workspaces, create branches, and push commits",
})
@JsonController("/github")
@injectable()
export class GithubController {
  constructor(
    @inject(GITHUB_TYPES.GithubService)
    private readonly githubService: IGithubService,
  ) {}

  // Added by AI: Returns the GitHub OAuth authorize URL for 1-click connect
  @Get("/oauth/url")
  @UseBefore(AuthMiddleware)
  @OpenAPI({
    summary: "Get GitHub OAuth authorization URL",
    security: [{ bearerAuth: [] }],
  })
  getOAuthUrl(
    @QueryParam("returnTo") returnTo: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.githubService.getOAuthUrl(req.authUser!.id, returnTo);
  }

  // Added by AI: Public OAuth callback — GitHub redirects the browser here with ?code=...&state=...
  @Get("/oauth/callback")
  @OpenAPI({ summary: "GitHub OAuth callback (redirects back to frontend)" })
  async oauthCallback(
    @QueryParam("code") code: string | undefined,
    @QueryParam("state") state: string | undefined,
    @Res() res: Response,
  ) {
    if (!code || !state) {
      throw new BadRequestError("Missing code or state parameter from GitHub");
    }
    const { redirectUrl } = await this.githubService.handleOAuthCallback(code, state);
    res.redirect(redirectUrl);
    return res;
  }

  @Post("/connect")
  @UseBefore(AuthMiddleware)
  @OpenAPI({
    summary: "Connect your GitHub account using a Personal Access Token (optional fallback)",
    security: [{ bearerAuth: [] }],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/ConnectGithubDto" },
        },
      },
    },
  })
  connect(@Body() body: ConnectGithubDto, @Req() req: AuthenticatedRequest) {
    return this.githubService.connectGithub(req.authUser!.id, body.token);
  }

  @Get("/status")
  @UseBefore(AuthMiddleware)
  @OpenAPI({
    summary: "Check whether the current user has GitHub connected",
    security: [{ bearerAuth: [] }],
  })
  status(@Req() req: AuthenticatedRequest) {
    return this.githubService.getStatus(req.authUser!.id);
  }

  @Post("/workspaces/:id/branches")
  @UseBefore(AuthMiddleware)
  @OpenAPI({
    summary: "Create a new GitHub branch for a linked workspace",
    security: [{ bearerAuth: [] }],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/CreateBranchDto" },
        },
      },
    },
  })
  createBranch(
    @Param("id") id: string,
    @Body() body: CreateBranchDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.githubService.createBranch(req.authUser!.id, id, body);
  }

  @Post("/workspaces/:id/push")
  @UseBefore(AuthMiddleware)
  @OpenAPI({
    summary: "Commit and push workspace files to the linked GitHub branch",
    security: [{ bearerAuth: [] }],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/PushChangesDto" },
        },
      },
    },
  })
  pushChanges(
    @Param("id") id: string,
    @Body() body: PushChangesDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.githubService.pushChanges(req.authUser!.id, id, body);
  }

  @Post("/workspaces/:id/create-repo")
  @UseBefore(AuthMiddleware)
  @OpenAPI({
    summary: "Create a new GitHub repository and push all workspace files as the initial commit",
    security: [{ bearerAuth: [] }],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/CreateGithubRepoDto" },
        },
      },
    },
  })
  createRepoAndPush(
    @Param("id") id: string,
    @Body() body: CreateGithubRepoDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.githubService.createRepoAndPush(req.authUser!.id, id, body);
  }

  // Added by AI: Pull latest changes from linked GitHub branch
  @Post("/workspaces/:id/pull")
  @UseBefore(AuthMiddleware)
  @OpenAPI({
    summary: "Pull latest files from the linked GitHub branch into the workspace",
    security: [{ bearerAuth: [] }],
  })
  pullLatest(@Param("id") id: string, @Req() req: AuthenticatedRequest) {
    return this.githubService.pullLatest(req.authUser!.id, id);
  }

  // Added by AI: List added, modified, and deleted files compared to GitHub branch HEAD
  @Get("/workspaces/:id/changes")
  @UseBefore(AuthMiddleware)
  @OpenAPI({
    summary: "Track file changes (added, modified, deleted) against the linked GitHub branch",
    security: [{ bearerAuth: [] }],
  })
  getChanges(@Param("id") id: string, @Req() req: AuthenticatedRequest) {
    return this.githubService.getChanges(req.authUser!.id, id);
  }

  // Added by AI: Get old (GitHub HEAD) vs new (workspace) content for side-by-side diff
  @Get("/workspaces/:id/diff")
  @UseBefore(AuthMiddleware)
  @OpenAPI({
    summary: "Get old vs new file content for side-by-side diff view",
    security: [{ bearerAuth: [] }],
  })
  getFileDiff(
    @Param("id") id: string,
    @QueryParam("path", { required: true }) filePath: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.githubService.getFileDiff(req.authUser!.id, id, filePath);
  }
}
