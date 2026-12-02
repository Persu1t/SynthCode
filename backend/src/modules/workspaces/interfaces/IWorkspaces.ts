// Added by AI: Workspace service interface and response types
import type { CategoryType, SourceType } from "../../../shared/interfaces/model.js";
import type { WorkspaceFileMeta } from "../../../shared/database/interfaces/IWorkspaceFileRepository.js";
import type {
  CreateWorkspaceDto,
  RenameFileDto,
  UpsertFileDto,
} from "../classes/validators/WorkspaceValidators.js";

export interface WorkspaceResponse {
  id: string;
  name: string;
  description?: string;
  source: SourceType;
  templateId: string | null;
  category: CategoryType | null;
  fileCount: number;
  totalBytes: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkspaceDetailResponse extends WorkspaceResponse {
  files: WorkspaceFileMeta[];
}

export interface WorkspaceFileResponse {
  id: string;
  filePath: string;
  fileLanguage: string;
  fileContent: string;
  sizeBytes: number;
  updatedAt: Date;
}

export interface ZipUploadSkippedEntry {
  path: string;
  reason: string;
}

export interface ZipUploadResponse {
  uploadedCount: number;
  skipped: ZipUploadSkippedEntry[];
  fileCount: number;
  totalBytes: number;
}

export interface IWorkspaces {
  createWorkspace(userId: string, dto: CreateWorkspaceDto): Promise<WorkspaceDetailResponse>;
  listWorkspaces(userId: string): Promise<WorkspaceResponse[]>;
  getWorkspace(userId: string, workspaceId: string): Promise<WorkspaceDetailResponse>;
  deleteWorkspace(userId: string, workspaceId: string): Promise<{ message: string }>;
  uploadZip(userId: string, workspaceId: string, zipBuffer: Buffer): Promise<ZipUploadResponse>;
  getFile(userId: string, workspaceId: string, filePath: string): Promise<WorkspaceFileResponse>;
  upsertFile(userId: string, workspaceId: string, dto: UpsertFileDto): Promise<WorkspaceFileResponse>;
  renameFile(userId: string, workspaceId: string, dto: RenameFileDto): Promise<{ message: string; filePath: string }>;
  deleteFile(userId: string, workspaceId: string, filePath: string): Promise<{ message: string }>;
}
