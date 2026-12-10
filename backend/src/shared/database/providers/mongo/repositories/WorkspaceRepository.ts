import { Collection, ObjectId, OptionalId } from "mongodb";
import { IWorkSpaceRepository, WorkspaceData } from "../../../interfaces/IWorkspaceRepository.js";
import { Workspaces } from "../../../../interfaces/model.js";
// Added by AI: Added injectable decorator required by InversifyJS
import { inject, injectable } from "inversify";
import { GLOBAL_TYPES } from "../../../../../types.js";
import { MongoDatabase } from "../Mongodatabase.js";

// Added by AI: Required so InversifyJS can instantiate WorkspaceRepository
@injectable()
export class WorkspaceRepository implements IWorkSpaceRepository {
  // Added by AI: OptionalId lets MongoDB auto-generate _id on insertOne
  private workspaces!: Collection<OptionalId<Workspaces>>;
  private initialized?: Promise<void>;

  constructor(
    @inject(GLOBAL_TYPES.Database)
    private readonly database: MongoDatabase,
  ) {}

  private async init(): Promise<void> {
    if (!this.initialized) {
      this.initialized = (async () => {
        this.workspaces =
          await this.database.getCollection<OptionalId<Workspaces>>("workspaces");
        await Promise.all([
          // Added by AI: Non-unique compound index so one user can own multiple workspaces
          this.workspaces.createIndex({ ownerId: 1, updatedAt: -1 }),
        ]);
      })().catch((err) => {
        // Added by AI: Reset on failure so a transient DB error doesn't permanently break the repo
        this.initialized = undefined;
        throw err;
      });
    }
    await this.initialized;
  }

  // Added by AI: Creates a new workspace initialized with fileCount: 0 and totalBytes: 0
  async createWorkspace(workspaceData: WorkspaceData): Promise<Workspaces> {
    await this.init();
    const now = new Date();
    const doc: OptionalId<Workspaces> = {
      ownerId: workspaceData.ownerId,
      name: workspaceData.name,
      description: workspaceData.description,
      source: workspaceData.source ?? "blank",
      templateId: workspaceData.templateId ?? null,
      category: workspaceData.category ?? null,
      fileCount: 0,
      totalBytes: 0,
      createdAt: now,
      updatedAt: now,
    };

    const result = await this.workspaces.insertOne(doc);
    const created = await this.workspaces.findOne({ _id: result.insertedId });
    if (!created) {
      throw new Error("Workspace was inserted but could not be read back");
    }
    return created as Workspaces;
  }

  // Added by AI: Return full Workspaces records sorted by most recently updated
  async getAllWorkspaces(ownerId: ObjectId): Promise<Workspaces[]> {
    await this.init();
    try {
      const workspaces = await this.workspaces
        .find({ ownerId })
        .sort({ updatedAt: -1 })
        .toArray();
      return workspaces as Workspaces[];
    } catch (error) {
      console.error("Error fetching workspaces:", error);
      throw error;
    }
  }

  // Added by AI: Return full Workspaces record
  async getWorkspaceById(workspaceId: ObjectId): Promise<Workspaces | null> {
    await this.init();
    try {
      const workspace = await this.workspaces.findOne({ _id: workspaceId });
      return workspace as Workspaces | null;
    } catch (error) {
      console.error("Error fetching workspace by ID:", error);
      throw error;
    }
  }

  async deleteWorkspace(workspaceId: ObjectId): Promise<{message: string}> {
    await this.init(); 
    try {
      const result = await this.workspaces.deleteOne({ _id: workspaceId });
      if (result.deletedCount === 0) {
        throw new Error(`Workspace with ID ${workspaceId} not found`);
      }
      return { message: "Workspace deleted successfully" };
    }catch(error) {
      console.error("Error deleting workspace:", error);
      throw error;
    }
  }

  async updateWorkspaceStats(workspaceId: ObjectId, fileCount: number, totalBytes: number): Promise<void> {
    await this.init();
    try {
      const result = await this.workspaces.updateOne(
        { _id: workspaceId },
        { $set: { fileCount, totalBytes, updatedAt: new Date() } }
      );
      if (result.matchedCount === 0) {
        throw new Error(`Workspace with ID ${workspaceId} not found`);
      }
    } catch (error) {
      console.error("Error updating workspace stats:", error);
      throw error;
    }
  }

  // Added by AI: Link or update GitHub repo/branch metadata on a workspace
  async updateWorkspaceGithubMeta(
    workspaceId: ObjectId,
    github: Workspaces["github"],
  ): Promise<void> {
    await this.init();
    const result = await this.workspaces.updateOne(
      { _id: workspaceId },
      { $set: { github: github ?? null, updatedAt: new Date() } },
    );
    if (result.matchedCount === 0) {
      throw new Error(`Workspace with ID ${workspaceId} not found`);
    }
  }
}
