// Repository interface for workspace_files collection
import type { ObjectId } from "mongodb";
import type { WorkspaceFile } from "../../interfaces/model.js";

export interface WorkspaceFileInput {
  workspaceId: ObjectId;
  ownerId: ObjectId;
  filePath: string;
  fileLanguage: string;
  fileContent: string;
  sizeBytes: number;
}

export interface WorkspaceFileMeta {
  id: string;
  filePath: string;
  fileLanguage: string;
  sizeBytes: number;
  updatedAt: Date;
}

export interface WorkspaceStats {
  fileCount: number;
  totalBytes: number;
}

export interface IWorkspaceFileRepository {
  listFilesMeta(workspaceId: ObjectId): Promise<WorkspaceFileMeta[]>;
  getFile(workspaceId: ObjectId, filePath: string): Promise<WorkspaceFile | null>;
  upsertFile(file: WorkspaceFileInput): Promise<WorkspaceFile>;
  bulkUpsertFiles(files: WorkspaceFileInput[]): Promise<number>;
  renameFile(
    workspaceId: ObjectId,
    oldPath: string,
    newPath: string,
    newLanguage: string,
  ): Promise<boolean>;
  deleteFile(workspaceId: ObjectId, filePath: string): Promise<boolean>;
  deleteAllForWorkspace(workspaceId: ObjectId): Promise<number>;
  computeStats(workspaceId: ObjectId): Promise<WorkspaceStats>;
  deleteFolderInWorkspace(workspaceId: ObjectId, folderPath: string): Promise<number>;
  renameFolderInWorkspace(workspaceId: ObjectId, oldPath: string, newPath: string): Promise<number>;
  // Fetch all files including content for GitHub push / repo creation
  listAllFilesWithContent(workspaceId: ObjectId): Promise<WorkspaceFile[]>;
  deleteNonEnvFilesForWorkspace(workspaceId: ObjectId): Promise<number>
}
