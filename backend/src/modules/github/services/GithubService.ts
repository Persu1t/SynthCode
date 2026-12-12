// Complete GitHub service (connect, status, listRepos, importRepo, createBranch, pushChanges, createRepoAndPush)
import { inject, injectable } from "inversify";
import { ObjectId } from "mongodb";
// createHash for computing Git blob SHA-1 locally to detect modified files in 1 API call
import { createHash } from "node:crypto";
// JWT signing/verification for CSRF-safe OAuth state parameter
import jwt, { type JwtPayload } from "jsonwebtoken";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "routing-controllers";
import { GLOBAL_TYPES } from "../../../types.js";
import { getJwtSecret, type UploadConfig } from "../../../config/app.js";
import type { Workspaces } from "../../../shared/interfaces/model.js";
import type { IUserRepository } from "../../../shared/database/interfaces/IUserRepository.js";
import type { IWorkSpaceRepository } from "../../../shared/database/interfaces/IWorkspaceRepository.js";
import type { IWorkspaceFileRepository } from "../../../shared/database/interfaces/IWorkspaceFileRepository.js";
import {
  inferLanguage,
  isBinaryContent,
  isEnvSecretFile,
  normalizeWorkspacePath,
  shouldIgnorePath,
} from "../../workspaces/utils/pathSafety.js";
import type {
  CreateBranchResponse,
  CreateGithubRepoResponse,
  FileChangeItem,
  FileDiffResponse,
  GithubStatusResponse,
  IGithubService,
  PullLatestResponse,
  PushChangesResponse,
  WorkspaceChangesResponse,
} from "../interfaces/IGithubService.js";
import type {
  CreateBranchDto,
  CreateGithubRepoDto,
  PushChangesDto,
} from "../classes/validators/GithubValidators.js";
import {
  decryptGithubToken,
  encryptGithubToken,
} from "../utils/githubCrypto.js";
import { githubFetch } from "../utils/githubClient.js";

interface RawGithubUser {
  login: string;
}

interface RawGithubRepo {
  id: number;
  name: string;
  full_name: string;
  owner: { login: string };
  description: string | null;
  private: boolean;
  default_branch: string;
  html_url: string;
  updated_at: string;
}

interface GithubTreeResponse {
  sha: string;
  tree: Array<{
    path: string;
    type: "blob" | "tree";
    sha: string;
    size?: number;
  }>;
}

interface GithubRefResponse {
  ref: string;
  object: { sha: string };
}

interface GithubCommitResponse {
  sha: string;
  tree: { sha: string };
}

@injectable()
export class GithubService implements IGithubService {
  constructor(
    @inject(GLOBAL_TYPES.UserRepository)
    private readonly userRepository: IUserRepository,
    @inject(GLOBAL_TYPES.WorkspaceRepository)
    private readonly workspaceRepository: IWorkSpaceRepository,
    @inject(GLOBAL_TYPES.WorkspaceFileRepository)
    private readonly fileRepository: IWorkspaceFileRepository,
    @inject(GLOBAL_TYPES.UploadConfig)
    private readonly uploadConfig: UploadConfig,
  ) {}

  private parseObjectId(id: string, label: string): ObjectId {
    if (!ObjectId.isValid(id)) {
      throw new BadRequestError(`Invalid ${label}`);
    }
    return new ObjectId(id);
  }

  private async getDecryptedToken(userId: string): Promise<string> {
    if (!ObjectId.isValid(userId)) {
      throw new UnauthorizedError("Invalid user");
    }
    const user = await this.userRepository.findById(new ObjectId(userId));
    if (!user?.githubToken) {
      throw new BadRequestError(
        "GitHub is not connected. Call POST /api/github/connect first.",
      );
    }
    return decryptGithubToken(user.githubToken);
  }

  private async getOwnedWorkspace(
    userId: string,
    workspaceId: string,
  ): Promise<{
    workspace: Workspaces;
    workspaceObjectId: ObjectId;
    ownerObjectId: ObjectId;
  }> {
    const ownerObjectId = this.parseObjectId(userId, "user ID");
    const workspaceObjectId = this.parseObjectId(workspaceId, "workspace ID");
    const workspace =
      await this.workspaceRepository.getWorkspaceById(workspaceObjectId);
    if (!workspace) throw new NotFoundError("Workspace not found");
    if (!workspace.ownerId || !workspace.ownerId.equals(ownerObjectId)) {
      throw new ForbiddenError("You do not have access to this workspace");
    }
    return { workspace, workspaceObjectId, ownerObjectId };
  }

  // Build GitHub OAuth authorize URL with signed state (userId + returnTo)
  getOAuthUrl(userId: string, returnTo = "/dashboard"): { url: string } {
    const clientId = process.env.GITHUB_CLIENT_ID;
    if (!clientId) {
      throw new BadRequestError(
        "GITHUB_CLIENT_ID is not configured in backend/.env",
      );
    }
    const safeReturnTo = returnTo.startsWith("/") ? returnTo : "/dashboard";
    const state = jwt.sign(
      { sub: userId, returnTo: safeReturnTo, type: "github_oauth" },
      getJwtSecret(),
      { algorithm: "HS256", expiresIn: 10 * 60 },
    );

    const params = new URLSearchParams({
      client_id: clientId,
      scope: "repo read:user",
      state,
    });

    return {
      url: `https://github.com/login/oauth/authorize?${params.toString()}`,
    };
  }

  // Exchange GitHub OAuth code for access token, encrypt & save, and return frontend redirect URL
  async handleOAuthCallback(
    code: string,
    state: string,
  ): Promise<{ redirectUrl: string }> {
    const clientId = process.env.GITHUB_CLIENT_ID;
    const clientSecret = process.env.GITHUB_CLIENT_SECRET;
    const frontendUrl = (
      process.env.FRONTEND_URL ?? "http://localhost:5173"
    ).replace(/\/+$/, "");

    if (!clientId || !clientSecret) {
      throw new BadRequestError(
        "GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET not configured",
      );
    }

    let userId: string;
    let returnTo = "/dashboard";
    try {
      const decoded = jwt.verify(state, getJwtSecret(), {
        algorithms: ["HS256"],
      }) as JwtPayload & { returnTo?: string; type?: string };
      if (
        typeof decoded === "string" ||
        decoded.type !== "github_oauth" ||
        !decoded.sub
      ) {
        throw new Error("Invalid state");
      }
      userId = decoded.sub;
      if (decoded.returnTo && decoded.returnTo.startsWith("/")) {
        returnTo = decoded.returnTo;
      }
    } catch {
      throw new UnauthorizedError("Invalid or expired GitHub OAuth state");
    }

    const tokenRes = await fetch(
      "https://github.com/login/oauth/access_token",
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code,
        }),
      },
    );

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenData.access_token) {
      throw new BadRequestError(
        tokenData.error_description ||
          tokenData.error ||
          "Failed to exchange GitHub OAuth code",
      );
    }

    await this.connectGithub(userId, tokenData.access_token);
    const sep = returnTo.includes("?") ? "&" : "?";
    return { redirectUrl: `${frontendUrl}${returnTo}${sep}github=connected` };
  }

  async connectGithub(
    userId: string,
    rawToken: string,
  ): Promise<GithubStatusResponse> {
    const token = rawToken.trim();
    const ghUser = await githubFetch<RawGithubUser>(token, "/user");
    const encrypted = encryptGithubToken(token);

    await this.userRepository.updateGithubCredentials(
      this.parseObjectId(userId, "user ID"),
      encrypted,
      ghUser.login,
    );

    return { connected: true, username: ghUser.login };
  }

  async getStatus(userId: string): Promise<GithubStatusResponse> {
    const user = await this.userRepository.findById(
      this.parseObjectId(userId, "user ID"),
    );
    return {
      connected: Boolean(user?.githubToken),
      username: user?.githubUsername ?? null,
    };
  }

  async getBranchesOfRepo(
    userId: string,
    workspaceId: string,
  ): Promise<string[]> {
    const token = await this.getDecryptedToken(userId);
    const { workspace } = await this.getOwnedWorkspace(userId, workspaceId);
    if (!workspace.github) {
      throw new BadRequestError(
        "Workspace is not linked to a GitHub repository",
      );
    }
    const { owner, repo } = workspace.github;
    const branches = await githubFetch<Array<{ name: string }>>(
      token,
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches`,
    );
    return branches.map((b) => b.name);
  }

  async createBranch(
    userId: string,
    workspaceId: string,
    dto: CreateBranchDto,
  ): Promise<CreateBranchResponse> {
    const token = await this.getDecryptedToken(userId);
    const { workspace, workspaceObjectId } = await this.getOwnedWorkspace(
      userId,
      workspaceId,
    );
    if (!workspace.github) {
      throw new BadRequestError(
        "Workspace is not linked to a GitHub repository",
      );
    }

    const { owner, repo, htmlUrl } = workspace.github;
    const fromBranch = dto.fromBranch?.trim() || workspace.github.branch;
    const branchName = dto.branchName.trim();

    const baseRef = await githubFetch<GithubRefResponse>(
      token,
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/ref/heads/${encodeURIComponent(fromBranch)}`,
    );

    await githubFetch<GithubRefResponse>(
      token,
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/refs`,
      {
        method: "POST",
        body: JSON.stringify({
          ref: `refs/heads/${branchName}`,
          sha: baseRef.object.sha,
        }),
      },
    );

    await this.workspaceRepository.updateWorkspaceGithubMeta(
      workspaceObjectId,
      {
        owner,
        repo,
        branch: branchName,
        htmlUrl,
      },
    );

    return {
      branch: branchName,
      fromBranch,
      sha: baseRef.object.sha,
    };
  }

  /** Shared 4-step GitHub Git Data API atomic commit helper */
  private async commitAndPushTree(
    token: string,
    owner: string,
    repo: string,
    branch: string,
    htmlUrl: string,
    workspaceObjectId: ObjectId,
    commitMessage: string,
    paths?: string[],
  ): Promise<PushChangesResponse> {
    const files =
      await this.fileRepository.listAllFilesWithContent(workspaceObjectId);
    // Never push .gitkeep or secret .env files to GitHub
    const validFiles = files.filter(
      (f) =>
        f.filePath !== ".gitkeep" &&
        !f.filePath.endsWith("/.gitkeep") &&
        !isEnvSecretFile(f.filePath),
    );
    const hasStagedPaths = Array.isArray(paths) && paths.length > 0;
    if (!hasStagedPaths && validFiles.length === 0) {
      throw new BadRequestError("Workspace has no files to push");
    }

    const repoBase = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

    // 1. Get current HEAD commit SHA for the target branch
    const headRef = await githubFetch<GithubRefResponse>(
      token,
      `${repoBase}/git/ref/heads/${encodeURIComponent(branch)}`,
    );
    const parentCommitSha = headRef.object.sha;

    // 2. Get base tree SHA from parent commit
    const parentCommit = await githubFetch<GithubCommitResponse>(
      token,
      `${repoBase}/git/commits/${parentCommitSha}`,
    );

    // 3. Build tree entries:
    //    - If staged `paths` are provided: apply ONLY those paths (content for add/modify, sha: null for deletes) on top of base_tree.
    //    - If no `paths` (initial create-repo push): omit base_tree so the repo matches workspace 1:1 (no stray GitHub README.md).
    let treeBody: Record<string, unknown>;
    let committedCount: number;

    if (hasStagedPaths) {
      const fileMap = new Map(validFiles.map((f) => [f.filePath, f]));
      const uniquePaths = [
        ...new Set(
          paths
            .map((p) => normalizeWorkspacePath(p))
            .filter((p): p is string => Boolean(p)),
        ),
      ].filter(
        (p) =>
          p !== ".gitkeep" && !p.endsWith("/.gitkeep") && !isEnvSecretFile(p),
      );
      if (uniquePaths.length === 0) {
        throw new BadRequestError("No valid staged files to commit");
      }

      const treeEntries = uniquePaths.map((filePath) => {
        const file = fileMap.get(filePath);
        if (file) {
          return {
            path: filePath,
            mode: "100644",
            type: "blob",
            content: file.fileContent,
          };
        }
        // Explicitly delete file on GitHub when it no longer exists in the workspace
        return {
          path: filePath,
          mode: "100644",
          type: "blob",
          sha: null,
        };
      });

      treeBody = { base_tree: parentCommit.tree.sha, tree: treeEntries };
      committedCount = treeEntries.length;
    } else {
      treeBody = {
        tree: validFiles.map((f) => ({
          path: f.filePath,
          mode: "100644",
          type: "blob",
          content: f.fileContent,
        })),
      };
      committedCount = validFiles.length;
    }

    const newTree = await githubFetch<{ sha: string }>(
      token,
      `${repoBase}/git/trees`,
      {
        method: "POST",
        body: JSON.stringify(treeBody),
      },
    );

    // 4. Create commit & update branch ref
    const newCommit = await githubFetch<{ sha: string }>(
      token,
      `${repoBase}/git/commits`,
      {
        method: "POST",
        body: JSON.stringify({
          message: commitMessage.trim(),
          tree: newTree.sha,
          parents: [parentCommitSha],
        }),
      },
    );

    await githubFetch(
      token,
      `${repoBase}/git/refs/heads/${encodeURIComponent(branch)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ sha: newCommit.sha, force: false }),
      },
    );

    return {
      commitSha: newCommit.sha,
      branch,
      fileCount: committedCount,
      compareUrl: `${htmlUrl}/compare/${encodeURIComponent(branch)}?expand=1`,
      repoUrl: htmlUrl,
    };
  }

  async pushChanges(
    userId: string,
    workspaceId: string,
    dto: PushChangesDto,
  ): Promise<PushChangesResponse> {
    const token = await this.getDecryptedToken(userId);
    const { workspace, workspaceObjectId } = await this.getOwnedWorkspace(
      userId,
      workspaceId,
    );
    if (!workspace.github) {
      throw new BadRequestError(
        "Workspace is not linked to a GitHub repository. Use create-repo first.",
      );
    }

    const branch = dto.branch?.trim() || workspace.github.branch;
    return await this.commitAndPushTree(
      token,
      workspace.github.owner,
      workspace.github.repo,
      branch,
      workspace.github.htmlUrl,
      workspaceObjectId,
      dto.commitMessage,
      dto.paths,
    );
  }

  async createRepoAndPush(
    userId: string,
    workspaceId: string,
    dto: CreateGithubRepoDto,
  ): Promise<CreateGithubRepoResponse> {
    const token = await this.getDecryptedToken(userId);
    const { workspaceObjectId } = await this.getOwnedWorkspace(
      userId,
      workspaceId,
    );

    const createdRepo = await githubFetch<RawGithubRepo>(token, "/user/repos", {
      method: "POST",
      body: JSON.stringify({
        name: dto.repoName.trim(),
        description: dto.description?.trim() || "Created with SynthCode IDE",
        private: Boolean(dto.isPrivate),
        auto_init: true,
      }),
    });

    const owner = createdRepo.owner.login;
    const repo = createdRepo.name;
    const branch = createdRepo.default_branch || "main";
    const htmlUrl = createdRepo.html_url;

    await this.workspaceRepository.updateWorkspaceGithubMeta(
      workspaceObjectId,
      {
        owner,
        repo,
        branch,
        htmlUrl,
      },
    );

    const pushResult = await this.commitAndPushTree(
      token,
      owner,
      repo,
      branch,
      htmlUrl,
      workspaceObjectId,
      dto.commitMessage?.trim() || "Initial commit from SynthCode",
    );

    return {
      ...pushResult,
      owner,
      repo,
    };
  }

  // Compute exact Git blob SHA-1 ("blob <size>\0<content>") for fast local vs remote diffing
  private computeGitBlobSha(content: string): string {
    const buf = Buffer.from(content, "utf8");
    const header = Buffer.from(`blob ${buf.byteLength}\0`, "utf8");
    return createHash("sha1").update(header).update(buf).digest("hex");
  }

  // Pull latest files from the linked GitHub branch (or an explicit sourceBranch like "main") into the workspace
  async pullLatest(
    userId: string,
    workspaceId: string,
    sourceBranch?: string,
  ): Promise<PullLatestResponse> {
    const token = await this.getDecryptedToken(userId);
    const { workspace, workspaceObjectId, ownerObjectId } =
      await this.getOwnedWorkspace(userId, workspaceId);
    if (!workspace.github) {
      throw new BadRequestError(
        "Workspace is not linked to a GitHub repository",
      );
    }

    const { owner, repo } = workspace.github;
    const targetBranch = sourceBranch?.trim() || workspace.github.branch;
    const treeRes = await githubFetch<GithubTreeResponse>(
      token,
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(targetBranch)}?recursive=1`,
    );

    const filteredBlobs = treeRes.tree
      .filter((item) => {
        if (item.type !== "blob") return false;
        const normalized = normalizeWorkspacePath(item.path);
        if (!normalized || shouldIgnorePath(normalized)) return false;
        if (item.size && item.size > this.uploadConfig.maxFileSizeBytes)
          return false;
        return true;
      })
      .slice(0, this.uploadConfig.maxFilesPerWorkspace);

    const maybeFiles = await Promise.all(
      filteredBlobs.map(async (item) => {
        const normalized = normalizeWorkspacePath(item.path)!;
        const blob = await githubFetch<{ content: string }>(
          token,
          `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${item.sha}`,
        );
        const bytes = Buffer.from(blob.content, "base64");
        if (isBinaryContent(normalized, bytes)) return null;

        return {
          workspaceId: workspaceObjectId,
          ownerId: ownerObjectId,
          filePath: normalized,
          fileLanguage: inferLanguage(normalized),
          fileContent: bytes.toString("utf8"),
          sizeBytes: bytes.byteLength,
        };
      }),
    );

    const filesToInsert = maybeFiles.filter((f) => f !== null);
    if (filesToInsert.length > 0) {
      await this.fileRepository.bulkUpsertFiles(filesToInsert);
    }

    const stats = await this.fileRepository.computeStats(workspaceObjectId);
    await this.workspaceRepository.updateWorkspaceStats(
      workspaceObjectId,
      stats.fileCount,
      stats.totalBytes,
    );

    return {
      branch: targetBranch,
      pulledCount: filesToInsert.length,
      fileCount: stats.fileCount,
      totalBytes: stats.totalBytes,
    };
  }

  // Track added, modified, and deleted files compared against the linked GitHub branch HEAD
  async getChanges(
    userId: string,
    workspaceId: string,
  ): Promise<WorkspaceChangesResponse> {
    const token = await this.getDecryptedToken(userId);
    const { workspace, workspaceObjectId } = await this.getOwnedWorkspace(
      userId,
      workspaceId,
    );
    if (!workspace.github) {
      throw new BadRequestError(
        "Workspace is not linked to a GitHub repository",
      );
    }

    const { owner, repo, branch } = workspace.github;
    const [treeRes, localFiles] = await Promise.all([
      githubFetch<GithubTreeResponse>(
        token,
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      ),
      this.fileRepository.listAllFilesWithContent(workspaceObjectId),
    ]);

    const remoteMap = new Map<string, string>();
    for (const item of treeRes.tree) {
      if (item.type !== "blob") continue;
      const normalized = normalizeWorkspacePath(item.path);
      if (!normalized || shouldIgnorePath(normalized)) continue;
      remoteMap.set(normalized, item.sha);
    }

    const localMap = new Map<string, string>();
    for (const file of localFiles) {
      if (
        file.filePath === ".gitkeep" ||
        file.filePath.endsWith("/.gitkeep") ||
        isEnvSecretFile(file.filePath)
      ) {
        continue;
      }
      localMap.set(file.filePath, this.computeGitBlobSha(file.fileContent));
    }

    const changes: FileChangeItem[] = [];
    for (const [path, localSha] of localMap) {
      const remoteSha = remoteMap.get(path);
      if (!remoteSha) {
        changes.push({ path, status: "added" });
      } else if (remoteSha !== localSha) {
        changes.push({ path, status: "modified" });
      }
    }
    for (const path of remoteMap.keys()) {
      if (!localMap.has(path)) {
        changes.push({ path, status: "deleted" });
      }
    }

    changes.sort((a, b) => a.path.localeCompare(b.path));
    return { branch, changes };
  }

  // Return old (GitHub HEAD) vs new (workspace) content for side-by-side DiffEditor
  async getFileDiff(
    userId: string,
    workspaceId: string,
    filePath: string,
  ): Promise<FileDiffResponse> {
    const token = await this.getDecryptedToken(userId);
    const { workspace, workspaceObjectId } = await this.getOwnedWorkspace(
      userId,
      workspaceId,
    );
    if (!workspace.github) {
      throw new BadRequestError(
        "Workspace is not linked to a GitHub repository",
      );
    }

    const normalized = normalizeWorkspacePath(filePath);
    if (!normalized) throw new BadRequestError("Invalid file path");

    const { owner, repo, branch } = workspace.github;
    const localFile = await this.fileRepository.getFile(
      workspaceObjectId,
      normalized,
    );
    const newContent = localFile?.fileContent ?? "";

    let oldContent = "";
    let existsRemote = false;
    try {
      const remoteFile = await githubFetch<{ content?: string }>(
        token,
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${normalized.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(branch)}`,
      );
      if (remoteFile.content) {
        oldContent = Buffer.from(remoteFile.content, "base64").toString("utf8");
        existsRemote = true;
      }
    } catch {
      existsRemote = false;
    }

    let status: FileDiffResponse["status"] = "unchanged";
    if (!existsRemote && localFile) status = "added";
    else if (existsRemote && !localFile) status = "deleted";
    else if (oldContent !== newContent) status = "modified";

    return { path: normalized, status, oldContent, newContent };
  }

  async gitCheckoutToBranch(
    userId: string,
    workspaceId: string,
    branch: string,
  ): Promise<any> {
    const token = await this.getDecryptedToken(userId);
    const { workspace, workspaceObjectId } = await this.getOwnedWorkspace(
      userId,
      workspaceId,
    );
    if (!workspace.github) {
      throw new BadRequestError(
        "Workspace is not linked to a GitHub repository",
      );
    }
    const fileChanges = await this.getChanges(userId, workspaceId);
    if (fileChanges.changes.length > 0) {
      throw new Error(
        "409 Please commit the changes to before switching to the new branch",
      );
    }
    const branches = await this.getBranchesOfRepo(userId, workspaceId);
    const hasBranch = branches.includes(branch);
    if (hasBranch) {
      await this.fileRepository.deleteNonEnvFilesForWorkspace(
        workspaceObjectId,
      );
      await this.workspaceRepository.updateWorkspaceGithubMeta(
        workspaceObjectId,
        {
          ...workspace.github,
          branch,
        },
      );
    }
    return this.pullLatest(userId, workspaceId);
  }

  async pullLatestMain(
    userId: string,
    workspaceId: string,
  ): Promise<PullLatestResponse> {
    const token = await this.getDecryptedToken(userId);
    const { workspace, workspaceObjectId, ownerObjectId } =
      await this.getOwnedWorkspace(userId, workspaceId);
    if (!workspace.github) {
      throw new BadRequestError(
        "Workspace is not linked to a GitHub repository",
      );
    }

    const { owner, repo } = workspace.github;
    const treeRes = await githubFetch<GithubTreeResponse>(
      token,
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${"main"}?recursive=1`,
    );

    const filteredBlobs = treeRes.tree
      .filter((item) => {
        if (item.type !== "blob") return false;
        const normalized = normalizeWorkspacePath(item.path);
        if (!normalized || shouldIgnorePath(normalized)) return false;
        if (item.size && item.size > this.uploadConfig.maxFileSizeBytes)
          return false;
        return true;
      })
      .slice(0, this.uploadConfig.maxFilesPerWorkspace);

    const maybeFiles = await Promise.all(
      filteredBlobs.map(async (item) => {
        const normalized = normalizeWorkspacePath(item.path)!;
        const blob = await githubFetch<{ content: string }>(
          token,
          `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${item.sha}`,
        );
        const bytes = Buffer.from(blob.content, "base64");
        if (isBinaryContent(normalized, bytes)) return null;

        return {
          workspaceId: workspaceObjectId,
          ownerId: ownerObjectId,
          filePath: normalized,
          fileLanguage: inferLanguage(normalized),
          fileContent: bytes.toString("utf8"),
          sizeBytes: bytes.byteLength,
        };
      }),
    );

    const filesToInsert = maybeFiles.filter((f) => f !== null);
    if (filesToInsert.length > 0) {
      await this.fileRepository.bulkUpsertFiles(filesToInsert);
    }

    const stats = await this.fileRepository.computeStats(workspaceObjectId);
    await this.workspaceRepository.updateWorkspaceStats(
      workspaceObjectId,
      stats.fileCount,
      stats.totalBytes,
    );

    return {
      pulledCount: filesToInsert.length,
      fileCount: stats.fileCount,
      totalBytes: stats.totalBytes,
    };
  }
}
