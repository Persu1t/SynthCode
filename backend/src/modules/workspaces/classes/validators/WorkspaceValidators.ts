// Added by AI: Request validation DTOs for the workspaces module
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from "class-validator";
import { JSONSchema } from "class-validator-jsonschema";
import type { CategoryType, SourceType } from "../../../../shared/interfaces/model.js";

export class CreateWorkspaceDto {
  @JSONSchema({ description: "Display name of the workspace", example: "My MERN App" })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @JSONSchema({ description: "Optional short description", example: "Fullstack starter project" })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @JSONSchema({ description: "Workspace source type", example: "template" })
  @IsOptional()
  @IsIn(["blank", "template", "upload"])
  source?: SourceType;

  @JSONSchema({ description: "Template ID when creating from a template", example: "mern-ts" })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  templateId?: string;

  @JSONSchema({ description: "Optional project category", example: "fullstack" })
  @IsOptional()
  @IsIn(["frontend", "backend", "fullstack"])
  category?: CategoryType;
}

export class UpsertFileDto {
  @JSONSchema({ description: "Relative file path inside the workspace", example: "src/App.tsx" })
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  path!: string;

  @JSONSchema({ description: "UTF-8 text content of the file", example: "export const x = 1;\n" })
  @IsString()
  content!: string;
}

export class RenameFileDto {
  @JSONSchema({ description: "Existing relative file path", example: "src/Old.tsx" })
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  oldPath!: string;

  @JSONSchema({ description: "New relative file path", example: "src/New.tsx" })
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  newPath!: string;
}

// Added by AI: DTO for renaming/moving a folder inside a workspace
export class RenameFolderDto extends RenameFileDto {}
