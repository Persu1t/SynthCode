// Added by AI: Workspaces REST controller (CRUD, ZIP upload, and file operations)
import { inject, injectable } from "inversify";
import multer from "multer";
import {
  BadRequestError,
  Body,
  Delete,
  Get,
  JsonController,
  Param,
  Patch,
  Post,
  Put,
  QueryParam,
  Req,
  UseBefore,
} from "routing-controllers";
import { OpenAPI } from "routing-controllers-openapi";
import { uploadConfig } from "../../../config/app.js";
import {
  AuthMiddleware,
  type AuthenticatedRequest,
} from "../../auth/middleware/AuthMiddleware.js";
import { WORKSPACE_TYPES } from "../types.js";
import type { IWorkspaces } from "../interfaces/IWorkspaces.js";
import {
  CreateWorkspaceDto,
  RenameFileDto,
  RenameFolderDto,
  UpsertFileDto,
} from "../classes/validators/WorkspaceValidators.js";

const zipUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: uploadConfig.maxZipSizeBytes },
}).single("file");

interface UploadedFileRequest extends AuthenticatedRequest {
  file?: Express.Multer.File;
}

@OpenAPI({
  tags: ["Workspaces"],
  description: "Workspace management, ZIP project upload, and file operations",
  security: [{ bearerAuth: [] }],
})
@JsonController("/workspaces")
@UseBefore(AuthMiddleware)
@injectable()
export class WorkspacesController {
  constructor(
    @inject(WORKSPACE_TYPES.workspaceService)
    private readonly workspacesService: IWorkspaces,
  ) {}

  @Get("/")
  @OpenAPI({ summary: "List all workspaces owned by the current user" })
  listWorkspaces(@Req() req: AuthenticatedRequest) {
    return this.workspacesService.listWorkspaces(req.authUser!.id);
  }

  @Post("/")
  @OpenAPI({
    summary: "Create a workspace (blank, upload, or from a starter template)",
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/CreateWorkspaceDto" },
        },
      },
    },
  })
  createWorkspace(
    @Body() body: CreateWorkspaceDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.workspacesService.createWorkspace(req.authUser!.id, body);
  }

  @Get("/:id")
  @OpenAPI({ summary: "Get workspace metadata and file tree" })
  getWorkspace(@Param("id") id: string, @Req() req: AuthenticatedRequest) {
    return this.workspacesService.getWorkspace(req.authUser!.id, id);
  }

  @Delete("/:id")
  @OpenAPI({ summary: "Delete a workspace and all of its files" })
  deleteWorkspace(@Param("id") id: string, @Req() req: AuthenticatedRequest) {
    return this.workspacesService.deleteWorkspace(req.authUser!.id, id);
  }

  @Post("/:id/upload-zip")
  @UseBefore(zipUploadMiddleware)
  @OpenAPI({
    summary: "Upload a .zip archive of local project files into a workspace",
    requestBody: {
      required: true,
      content: {
        "multipart/form-data": {
          schema: {
            type: "object",
            properties: {
              file: { type: "string", format: "binary" },
            },
            required: ["file"],
          },
        },
      },
    },
  })

  uploadZip(@Param("id") id: string, @Req() req: UploadedFileRequest) {
    if (!req.file?.buffer) {
      throw new BadRequestError('Missing ZIP file in form field "file"');
    }
    return this.workspacesService.uploadZip(
      req.authUser!.id,
      id,
      req.file.buffer,
    );
  }

  @Get("/:id/files")
  @OpenAPI({ summary: "Read a single file from a workspace by relative path" })
  getFile(
    @Param("id") id: string,
    @QueryParam("path", { required: true }) filePath: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.workspacesService.getFile(req.authUser!.id, id, filePath);
  }

  @Put("/:id/files")
  @OpenAPI({
    summary: "Create or update a file inside a workspace",
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/UpsertFileDto" },
        },
      },
    },
  })
  upsertFile(
    @Param("id") id: string,
    @Body() body: UpsertFileDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.workspacesService.upsertFile(req.authUser!.id, id, body);
  }

  @Patch("/:id/files/rename")
  @OpenAPI({
    summary: "Rename or move a file inside a workspace",
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/RenameFileDto" },
        },
      },
    },
  })
  
  renameFile(
    @Param("id") id: string,
    @Body() body: RenameFileDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.workspacesService.renameFile(req.authUser!.id, id, body);
  }

  @Delete("/:id/files")
  @OpenAPI({ summary: "Delete a single file from a workspace" })
  deleteFile(
    @Param("id") id: string,
    @QueryParam("path", { required: true }) filePath: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.workspacesService.deleteFile(req.authUser!.id, id, filePath);
  }

  // Added by AI: Folder rename and recursive delete endpoints
  @Patch("/:id/folders/rename")
  @OpenAPI({
    summary: "Rename or move a folder and all nested files inside a workspace",
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/RenameFolderDto" },
        },
      },
    },
  })
  renameFolder(
    @Param("id") id: string,
    @Body() body: RenameFolderDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.workspacesService.renameFolder(req.authUser!.id, id, body);
  }

  @Delete("/:id/folders")
  @OpenAPI({ summary: "Delete a folder and all nested files from a workspace" })
  deleteFolder(
    @Param("id") id: string,
    @QueryParam("path", { required: true }) folderPath: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.workspacesService.deleteFolder(req.authUser!.id, id, folderPath);
  }
}
