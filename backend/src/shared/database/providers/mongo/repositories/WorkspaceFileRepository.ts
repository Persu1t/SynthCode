// MongoDB repository for workspace_files collection
import { Collection, ObjectId, OptionalId } from "mongodb";
import { inject, injectable } from "inversify";
import { GLOBAL_TYPES } from "../../../../../types.js";
import { MongoDatabase } from "../Mongodatabase.js";
import type { WorkspaceFile } from "../../../../interfaces/model.js";
import type {
  IWorkspaceFileRepository,
  WorkspaceFileInput,
  WorkspaceFileMeta,
  WorkspaceStats,
} from "../../../interfaces/IWorkspaceFileRepository.js";

@injectable()
export class WorkspaceFileRepository implements IWorkspaceFileRepository {
  private files!: Collection<OptionalId<WorkspaceFile>>;
  private initialized?: Promise<void>;

  constructor(
    @inject(GLOBAL_TYPES.Database)
    private readonly database: MongoDatabase,
  ) {}

  private async init(): Promise<void> {
    if (!this.initialized) {
      this.initialized = (async () => {
        this.files =
          await this.database.getCollection<OptionalId<WorkspaceFile>>(
            "workspace_files",
          );
        await Promise.all([
          this.files.createIndex({ workspaceId: 1, filePath: 1 }, { unique: true }),
          this.files.createIndex({ workspaceId: 1 }),
        ]);
      })().catch((err) => {
        this.initialized = undefined;
        throw err;
      });
    }
    await this.initialized;
  }

  async listFilesMeta(workspaceId: ObjectId): Promise<WorkspaceFileMeta[]> {
    await this.init();
    const docs = await this.files
      .find(
        { workspaceId },
        { projection: { fileContent: 0 } },
      )
      .sort({ filePath: 1 })
      .toArray();

    return docs.map((doc) => ({
      id: doc._id!.toString(),
      filePath: doc.filePath,
      fileLanguage: doc.fileLanguage,
      sizeBytes: doc.sizeBytes,
      updatedAt: doc.updatedAt,
    }));
  }

  async getFile(
    workspaceId: ObjectId,
    filePath: string,
  ): Promise<WorkspaceFile | null> {
    await this.init();
    const doc = await this.files.findOne({ workspaceId, filePath });
    return doc as WorkspaceFile | null;
  }

  async upsertFile(file: WorkspaceFileInput): Promise<WorkspaceFile> {
    await this.init();
    const now = new Date();
    await this.files.updateOne(
      { workspaceId: file.workspaceId, filePath: file.filePath },
      {
        $set: {
          ownerId: file.ownerId,
          fileLanguage: file.fileLanguage,
          fileContent: file.fileContent,
          sizeBytes: file.sizeBytes,
          updatedAt: now,
        },
        $setOnInsert: {
          workspaceId: file.workspaceId,
          filePath: file.filePath,
        },
      },
      { upsert: true },
    );

    const saved = await this.files.findOne({
      workspaceId: file.workspaceId,
      filePath: file.filePath,
    });
    if (!saved) {
      throw new Error(`File "${file.filePath}" could not be read back after save`);
    }
    return saved as WorkspaceFile;
  }

  async bulkUpsertFiles(files: WorkspaceFileInput[]): Promise<number> {
    if (files.length === 0) return 0;
    await this.init();
    const now = new Date();

    const ops = files.map((file) => ({
      updateOne: {
        filter: { workspaceId: file.workspaceId, filePath: file.filePath },
        update: {
          $set: {
            ownerId: file.ownerId,
            fileLanguage: file.fileLanguage,
            fileContent: file.fileContent,
            sizeBytes: file.sizeBytes,
            updatedAt: now,
          },
          $setOnInsert: {
            workspaceId: file.workspaceId,
            filePath: file.filePath,
          },
        },
        upsert: true,
      },
    }));

    const result = await this.files.bulkWrite(ops, { ordered: false });
    return result.upsertedCount + result.modifiedCount + result.matchedCount;
  }

  async renameFile(
    workspaceId: ObjectId,
    oldPath: string,
    newPath: string,
    newLanguage: string,
  ): Promise<boolean> {
    await this.init();
    const result = await this.files.updateOne(
      { workspaceId, filePath: oldPath },
      {
        $set: {
          filePath: newPath,
          fileLanguage: newLanguage,
          updatedAt: new Date(),
        },
      },
    );
    return result.matchedCount === 1;
  }

  async deleteFile(workspaceId: ObjectId, filePath: string): Promise<boolean> {
    await this.init();
    const result = await this.files.deleteOne({ workspaceId, filePath });
    return result.deletedCount === 1;
  }

  async deleteAllForWorkspace(workspaceId: ObjectId): Promise<number> {
    await this.init();
    const result = await this.files.deleteMany({ workspaceId });
    return result.deletedCount;
  }

  async computeStats(workspaceId: ObjectId): Promise<WorkspaceStats> {
    await this.init();
    const rows = await this.files
      .aggregate<{ fileCount: number; totalBytes: number }>([
        { $match: { workspaceId } },
        {
          $group: {
            _id: null,
            fileCount: { $sum: 1 },
            totalBytes: { $sum: "$sizeBytes" },
          },
        },
      ])
      .toArray();

    return rows[0] ?? { fileCount: 0, totalBytes: 0 };
  }

  async deleteFolderInWorkspace(workspaceId: ObjectId, folderPath: string): Promise<number> {
    await this.init();
    const regex = new RegExp(`^${folderPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/`);
    try {
      const result = await this.files.deleteMany({ workspaceId, filePath: { $regex: regex } });
      return result.deletedCount;
    }catch (error) {
      console.error("Error deleting folder in workspace:", error);
      throw error;
    }
  }

  async renameFolderInWorkspace(workspaceId: ObjectId, oldPath: string, newPath: string): Promise<number> {
    await this.init();
    const regex = new RegExp(`^${oldPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/`);
    try {
      const result = await this.files.updateMany(
        { workspaceId, filePath: { $regex: regex } },
        [
          {
            $set: {
              filePath: {
                $concat: [
                  newPath,
                  { $substr: ["$filePath", oldPath.length, { $strLenCP: "$filePath" }] },
                ],
              },
              updatedAt: new Date(),
            },
          },
        ],
      );
      return result.modifiedCount;
    } catch (error) {
      console.error("Error renaming folder in workspace:", error);
      throw error;
    }
  }

  // Fetch all files with full content for GitHub push / repo creation
  async listAllFilesWithContent(workspaceId: ObjectId): Promise<WorkspaceFile[]> {
    await this.init();
    const docs = await this.files
      .find({ workspaceId })
      .sort({ filePath: 1 })
      .toArray();
    return docs as WorkspaceFile[];
  }

  async deleteNonEnvFilesForWorkspace(workspaceId: ObjectId): Promise<number> {
  await this.init();
  const result = await this.files.deleteMany({
    workspaceId,
    filePath: { $nin: [".env", ".env.local", ".env.development", ".env.production"] },
  });
  return result.deletedCount;
}
  
}
