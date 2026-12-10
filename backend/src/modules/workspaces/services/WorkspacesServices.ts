// Added by AI: Workspace business logic (CRUD, template hydration, ZIP upload, and file operations)
import { inject, injectable } from "inversify";
import { ObjectId } from "mongodb";
import { unzipSync } from "fflate";
import {
  BadRequestError,
  ForbiddenError,
  HttpError,
  NotFoundError,
} from "routing-controllers";
import { GLOBAL_TYPES } from "../../../types.js";
import type { UploadConfig } from "../../../config/app.js";
import type { Workspaces } from "../../../shared/interfaces/model.js";
import type { IWorkSpaceRepository } from "../../../shared/database/interfaces/IWorkspaceRepository.js";
import type {
  IWorkspaceFileRepository,
  WorkspaceFileInput,
} from "../../../shared/database/interfaces/IWorkspaceFileRepository.js";
import { TEMPLATE_TYPES } from "../../templates/types.js";
import type { ITemplateService } from "../../templates/interfaces/ITemplateService.js";
import type {
  IWorkspaces,
  WorkspaceDetailResponse,
  WorkspaceFileResponse,
  WorkspaceResponse,
  ZipUploadResponse,
  ZipUploadSkippedEntry,
} from "../interfaces/IWorkspaces.js";
import type {
  CreateWorkspaceDto,
  RenameFileDto,
  RenameFolderDto,
  UpsertFileDto,
} from "../classes/validators/WorkspaceValidators.js";
import {
  inferLanguage,
  isBinaryContent,
  normalizeWorkspacePath,
  shouldIgnorePath,
} from "../utils/pathSafety.js";

@injectable()
export class WorkspacesService implements IWorkspaces {
  constructor(
    @inject(GLOBAL_TYPES.WorkspaceRepository)
    private readonly workspaceRepository: IWorkSpaceRepository,
    @inject(GLOBAL_TYPES.WorkspaceFileRepository)
    private readonly fileRepository: IWorkspaceFileRepository,
    @inject(TEMPLATE_TYPES.TemplateService)
    private readonly templateService: ITemplateService,
    @inject(GLOBAL_TYPES.UploadConfig)
    private readonly uploadConfig: UploadConfig,
  ) {}

  private parseObjectId(id: string, label: string): ObjectId {
    if (!ObjectId.isValid(id)) {
      throw new BadRequestError(`Invalid ${label}`);
    }
    return new ObjectId(id);
  }

  private toWorkspaceResponse(ws: Workspaces): WorkspaceResponse {
    return {
      id: ws._id!.toString(),
      name: ws.name,
      description: ws.description,
      source: ws.source ?? "blank",
      templateId: ws.templateId ?? null,
      category: ws.category ?? null,
      fileCount: ws.fileCount,
      totalBytes: ws.totalBytes,
      github: ws.github ?? null,
      createdAt: ws.createdAt,
      updatedAt: ws.updatedAt,
    };
  }

  private async getOwnedWorkspace(
    userId: string,
    workspaceId: string,
  ): Promise<{ workspace: Workspaces; workspaceObjectId: ObjectId; ownerObjectId: ObjectId }> {
    const ownerObjectId = this.parseObjectId(userId, "user ID");
    const workspaceObjectId = this.parseObjectId(workspaceId, "workspace ID");
    const workspace = await this.workspaceRepository.getWorkspaceById(workspaceObjectId);
    if (!workspace) {
      throw new NotFoundError("Workspace not found");
    }
    if (!workspace.ownerId || !workspace.ownerId.equals(ownerObjectId)) {
      throw new ForbiddenError("You do not have access to this workspace");
    }
    return { workspace, workspaceObjectId, ownerObjectId };
  }

  private async syncStats(workspaceObjectId: ObjectId): Promise<{ fileCount: number; totalBytes: number }> {
    const stats = await this.fileRepository.computeStats(workspaceObjectId);
    await this.workspaceRepository.updateWorkspaceStats(
      workspaceObjectId,
      stats.fileCount,
      stats.totalBytes,
    );
    return stats;
  }

  async createWorkspace(
    userId: string,
    dto: CreateWorkspaceDto,
  ): Promise<WorkspaceDetailResponse> {
    const ownerObjectId = this.parseObjectId(userId, "user ID");
    const template = dto.templateId
      ? this.templateService.getTemplateById(dto.templateId)
      : null;

    const workspace = await this.workspaceRepository.createWorkspace({
      ownerId: ownerObjectId,
      name: dto.name.trim(),
      description: dto.description?.trim(),
      source: template ? "template" : (dto.source ?? "blank"),
      templateId: template ? template.id : null,
      category: template ? template.category : (dto.category ?? null),
    });

    const workspaceObjectId = workspace._id!;

    if (template && template.files.length > 0) {
      const fileInputs: WorkspaceFileInput[] = template.files.map((file) => {
        const normalized = normalizeWorkspacePath(file.path) ?? file.path;
        return {
          workspaceId: workspaceObjectId,
          ownerId: ownerObjectId,
          filePath: normalized,
          fileLanguage: file.language || inferLanguage(normalized),
          fileContent: file.content,
          sizeBytes: Buffer.byteLength(file.content, "utf8"),
        };
      });

      await this.fileRepository.bulkUpsertFiles(fileInputs);
      const stats = await this.syncStats(workspaceObjectId);
      workspace.fileCount = stats.fileCount;
      workspace.totalBytes = stats.totalBytes;
    }

    const files = await this.fileRepository.listFilesMeta(workspaceObjectId);
    return {
      ...this.toWorkspaceResponse(workspace),
      files,
    };
  }

  async listWorkspaces(userId: string): Promise<WorkspaceResponse[]> {
    const ownerObjectId = this.parseObjectId(userId, "user ID");
    const workspaces = await this.workspaceRepository.getAllWorkspaces(ownerObjectId);
    return workspaces.map((ws) => this.toWorkspaceResponse(ws));
  }

  async getWorkspace(
    userId: string,
    workspaceId: string,
  ): Promise<WorkspaceDetailResponse> {
    const { workspace, workspaceObjectId } = await this.getOwnedWorkspace(userId, workspaceId);
    const files = await this.fileRepository.listFilesMeta(workspaceObjectId);
    return {
      ...this.toWorkspaceResponse(workspace),
      files,
    };
  }

  async deleteWorkspace(
    userId: string,
    workspaceId: string,
  ): Promise<{ message: string }> {
    const { workspaceObjectId } = await this.getOwnedWorkspace(userId, workspaceId);
    await this.fileRepository.deleteAllForWorkspace(workspaceObjectId);
    return this.workspaceRepository.deleteWorkspace(workspaceObjectId);
  }

  async uploadZip(
    userId: string,
    workspaceId: string,
    zipBuffer: Buffer,
  ): Promise<ZipUploadResponse> {
    if (!zipBuffer || zipBuffer.length === 0) {
      throw new BadRequestError("ZIP file is empty");
    }
    if (zipBuffer.length > this.uploadConfig.maxZipSizeBytes) {
      throw new HttpError(413, "ZIP archive exceeds maximum allowed size");
    }

    const { workspaceObjectId, ownerObjectId } = await this.getOwnedWorkspace(
      userId,
      workspaceId,
    );

    let extracted: Record<string, Uint8Array>;
    try {
      extracted = unzipSync(new Uint8Array(zipBuffer));
    } catch {
      throw new BadRequestError("Invalid or corrupted ZIP archive");
    }

    // Detect if all entries share a single top-level wrapper folder (e.g. "my-app/src/index.ts")
    const rawKeys = Object.keys(extracted).filter((k) => !k.endsWith("/"));
    const firstSegments = new Set(
      rawKeys
        .map((k) => normalizeWorkspacePath(k))
        .filter((p): p is string => p !== null && !shouldIgnorePath(p))
        .map((p) => (p.includes("/") ? p.split("/")[0] : "")),
    );
    const sharedRoot =
      firstSegments.size === 1 && !firstSegments.has("")
        ? [...firstSegments][0]
        : null;

    const skipped: ZipUploadSkippedEntry[] = [];
    const filesToUpsert: WorkspaceFileInput[] = [];
    let runningBytes = 0;

    for (const [rawKey, bytes] of Object.entries(extracted)) {
      if (rawKey.endsWith("/")) continue; // directory entry

      let normalized = normalizeWorkspacePath(rawKey);
      if (!normalized) {
        skipped.push({ path: rawKey, reason: "Invalid or unsafe path" });
        continue;
      }

      if (sharedRoot && normalized.startsWith(`${sharedRoot}/`)) {
        normalized = normalized.slice(sharedRoot.length + 1);
      }
      if (!normalized) continue;

      if (shouldIgnorePath(normalized)) {
        skipped.push({ path: normalized, reason: "Ignored path" });
        continue;
      }

      if (bytes.byteLength > this.uploadConfig.maxFileSizeBytes) {
        skipped.push({ path: normalized, reason: "File exceeds max file size" });
        continue;
      }

      if (isBinaryContent(normalized, bytes)) {
        skipped.push({ path: normalized, reason: "Binary file skipped" });
        continue;
      }

      if (filesToUpsert.length >= this.uploadConfig.maxFilesPerWorkspace) {
        skipped.push({ path: normalized, reason: "Workspace file count limit reached" });
        continue;
      }

      if (runningBytes + bytes.byteLength > this.uploadConfig.maxWorkspaceSizeBytes) {
        skipped.push({ path: normalized, reason: "Workspace size limit reached" });
        continue;
      }

      const content = Buffer.from(bytes).toString("utf8");
      runningBytes += bytes.byteLength;

      filesToUpsert.push({
        workspaceId: workspaceObjectId,
        ownerId: ownerObjectId,
        filePath: normalized,
        fileLanguage: inferLanguage(normalized),
        fileContent: content,
        sizeBytes: bytes.byteLength,
      });
    }

    if (filesToUpsert.length === 0) {
      throw new BadRequestError("No valid text source files found in ZIP archive");
    }

    await this.fileRepository.bulkUpsertFiles(filesToUpsert);
    const stats = await this.syncStats(workspaceObjectId);

    return {
      uploadedCount: filesToUpsert.length,
      skipped,
      fileCount: stats.fileCount,
      totalBytes: stats.totalBytes,
    };
  }

  async getFile(
    userId: string,
    workspaceId: string,
    filePath: string,
  ): Promise<WorkspaceFileResponse> {
    const { workspaceObjectId } = await this.getOwnedWorkspace(userId, workspaceId);
    const normalized = normalizeWorkspacePath(filePath);
    if (!normalized) {
      throw new BadRequestError("Invalid file path");
    }

    const file = await this.fileRepository.getFile(workspaceObjectId, normalized);
    if (!file) {
      throw new NotFoundError(`File "${normalized}" not found`);
    }

    return {
      id: file._id!.toString(),
      filePath: file.filePath,
      fileLanguage: file.fileLanguage,
      fileContent: file.fileContent,
      sizeBytes: file.sizeBytes,
      updatedAt: file.updatedAt,
    };
  }

  async upsertFile(
    userId: string,
    workspaceId: string,
    dto: UpsertFileDto,
  ): Promise<WorkspaceFileResponse> {
    const { workspaceObjectId, ownerObjectId } = await this.getOwnedWorkspace(
      userId,
      workspaceId,
    );
    const normalized = normalizeWorkspacePath(dto.path);
    // Added by AI: Allow creating/editing .env files inside the workspace (still excluded from GitHub pushes)
    if (!normalized || shouldIgnorePath(normalized, { allowEnv: true })) {
      throw new BadRequestError("Invalid or disallowed file path");
    }

    const sizeBytes = Buffer.byteLength(dto.content, "utf8");
    if (sizeBytes > this.uploadConfig.maxFileSizeBytes) {
      throw new HttpError(413, "File exceeds maximum allowed size");
    }

    const saved = await this.fileRepository.upsertFile({
      workspaceId: workspaceObjectId,
      ownerId: ownerObjectId,
      filePath: normalized,
      fileLanguage: inferLanguage(normalized),
      fileContent: dto.content,
      sizeBytes,
    });

    await this.syncStats(workspaceObjectId);

    return {
      id: saved._id!.toString(),
      filePath: saved.filePath,
      fileLanguage: saved.fileLanguage,
      fileContent: saved.fileContent,
      sizeBytes: saved.sizeBytes,
      updatedAt: saved.updatedAt,
    };
  }

  async renameFile(
    userId: string,
    workspaceId: string,
    dto: RenameFileDto,
  ): Promise<{ message: string; filePath: string }> {
    const { workspaceObjectId } = await this.getOwnedWorkspace(userId, workspaceId);
    const oldNormalized = normalizeWorkspacePath(dto.oldPath);
    const newNormalized = normalizeWorkspacePath(dto.newPath);

    if (!oldNormalized || !newNormalized || shouldIgnorePath(newNormalized, { allowEnv: true })) {
      throw new BadRequestError("Invalid file path");
    }

    const existingTarget = await this.fileRepository.getFile(
      workspaceObjectId,
      newNormalized,
    );
    if (existingTarget) {
      throw new HttpError(409, `A file already exists at "${newNormalized}"`);
    }

    const renamed = await this.fileRepository.renameFile(
      workspaceObjectId,
      oldNormalized,
      newNormalized,
      inferLanguage(newNormalized),
    );
    if (!renamed) {
      throw new NotFoundError(`File "${oldNormalized}" not found`);
    }

    return { message: "File renamed successfully", filePath: newNormalized };
  }

  async deleteFile(
    userId: string,
    workspaceId: string,
    filePath: string,
  ): Promise<{ message: string }> {
    const { workspaceObjectId } = await this.getOwnedWorkspace(userId, workspaceId);
    const normalized = normalizeWorkspacePath(filePath);
    if (!normalized) {
      throw new BadRequestError("Invalid file path");
    }

    const deleted = await this.fileRepository.deleteFile(workspaceObjectId, normalized);
    if (!deleted) {
      throw new NotFoundError(`File "${normalized}" not found`);
    }

    await this.syncStats(workspaceObjectId);
    return { message: "File deleted successfully" };
  }

  // Added by AI: Rename/move a folder and all nested files inside a workspace
  async renameFolder(
    userId: string,
    workspaceId: string,
    dto: RenameFolderDto,
  ): Promise<{ message: string; folderPath: string; updatedCount: number }> {
    const { workspaceObjectId } = await this.getOwnedWorkspace(userId, workspaceId);
    const oldNormalized = normalizeWorkspacePath(dto.oldPath.replace(/\/+$/, ""));
    const newNormalized = normalizeWorkspacePath(dto.newPath.replace(/\/+$/, ""));

    if (!oldNormalized || !newNormalized || shouldIgnorePath(newNormalized)) {
      throw new BadRequestError("Invalid folder path");
    }
    if (oldNormalized === newNormalized) {
      return { message: "Folder path unchanged", folderPath: newNormalized, updatedCount: 0 };
    }
    if (newNormalized.startsWith(`${oldNormalized}/`)) {
      throw new BadRequestError("Cannot move a folder inside itself");
    }

    const updatedCount = await this.fileRepository.renameFolderInWorkspace(
      workspaceObjectId,
      oldNormalized,
      newNormalized,
    );
    if (updatedCount === 0) {
      throw new NotFoundError(`Folder "${oldNormalized}" not found`);
    }

    return {
      message: "Folder renamed successfully",
      folderPath: newNormalized,
      updatedCount,
    };
  }

  // Added by AI: Recursively delete a folder and all nested files, then sync workspace stats
  async deleteFolder(
    userId: string,
    workspaceId: string,
    folderPath: string,
  ): Promise<{ message: string; deletedCount: number }> {
    const { workspaceObjectId } = await this.getOwnedWorkspace(userId, workspaceId);
    const normalized = normalizeWorkspacePath(folderPath.replace(/\/+$/, ""));
    if (!normalized) {
      throw new BadRequestError("Invalid folder path");
    }

    const deletedCount = await this.fileRepository.deleteFolderInWorkspace(
      workspaceObjectId,
      normalized,
    );
    if (deletedCount === 0) {
      throw new NotFoundError(`Folder "${normalized}" not found`);
    }

    await this.syncStats(workspaceObjectId);
    return { message: "Folder deleted successfully", deletedCount };
  }
}
