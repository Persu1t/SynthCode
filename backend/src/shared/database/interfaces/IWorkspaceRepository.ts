import { ObjectId } from "mongodb";
import { CategoryType, SourceType, Workspaces } from "../../interfaces/model.js";

export interface WorkspaceData {
    ownerId: ObjectId;
    name: string;
    description?: string;
    source?: SourceType;
    templateId?: string | null;
    category: CategoryType | null;
}
// Added by AI: Typed return values to Workspaces instead of any
export interface IWorkSpaceRepository {
    createWorkspace(workspaceData: WorkspaceData): Promise<Workspaces>;
    getAllWorkspaces(ownerId: ObjectId): Promise<Workspaces[]>;
    getWorkspaceById(workspaceId: ObjectId): Promise<Workspaces | null>;
    deleteWorkspace(workspaceId: ObjectId): Promise<{message: string}>;
    updateWorkspaceStats(workspaceId: ObjectId, fileCount: number, totalBytes: number): Promise<void>;
    // Added by AI: Link or update GitHub repo/branch metadata on a workspace
    updateWorkspaceGithubMeta(
      workspaceId: ObjectId,
      github: Workspaces["github"],
    ): Promise<void>;
}