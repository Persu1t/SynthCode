// Complete GitHub service interface and response types
import { ObjectId } from "mongodb";
import type {
  CreateBranchDto,
  CreateGithubRepoDto,
  PushChangesDto,
} from "../classes/validators/GithubValidators.js";

export interface GithubStatusResponse {
  connected: boolean;
  username: string | null;
}

export interface CreateBranchResponse {
  branch: string;
  fromBranch: string;
  sha: string;
}

export interface PushChangesResponse {
  commitSha: string;
  branch: string;
  fileCount: number;
  compareUrl: string;
  repoUrl: string;
}

export interface CreateGithubRepoResponse extends PushChangesResponse {
  owner: string;
  repo: string;
}

// Types for GitHub Pull, Change Tracking, and File Diff
export interface PullLatestResponse {
  branch?: string;
  pulledCount: number;
  fileCount: number;
  totalBytes: number;
}

export type FileChangeStatus = "added" | "modified" | "deleted";

export interface FileChangeItem {
  path: string;
  status: FileChangeStatus;
}

export interface WorkspaceChangesResponse {
  branch: string;
  changes: FileChangeItem[];
}

export interface FileDiffResponse {
  path: string;
  status: FileChangeStatus | "unchanged";
  oldContent: string;
  newContent: string;
}

export interface IGithubService {
  // GitHub OAuth URL generator and callback handler
  getOAuthUrl(userId: string, returnTo?: string): { url: string };
  handleOAuthCallback(code: string, state: string): Promise<{ redirectUrl: string }>;
  connectGithub(userId: string, token: string): Promise<GithubStatusResponse>;
  getStatus(userId: string): Promise<GithubStatusResponse>;
  createBranch(userId: string, workspaceId: string, dto: CreateBranchDto): Promise<CreateBranchResponse>;
  pushChanges(userId: string, workspaceId: string, dto: PushChangesDto): Promise<PushChangesResponse>;
  createRepoAndPush(userId: string, workspaceId: string, dto: CreateGithubRepoDto): Promise<CreateGithubRepoResponse>;
  pullLatest(userId: string, workspaceId: string, sourceBranch?: string): Promise<PullLatestResponse>;
  getChanges(userId: string, workspaceId: string): Promise<WorkspaceChangesResponse>;
  getFileDiff(userId: string, workspaceId: string, filePath: string): Promise<FileDiffResponse>;
  getBranchesOfRepo(userId: string, workspaceId: string): Promise<string[]>;
  gitCheckoutToBranch(userId: string, workspaceId: string, branch: string): Promise<any>;
  pullLatestMain(
      userId: string,
      workspaceId: string,
    ): Promise<PullLatestResponse>
}
