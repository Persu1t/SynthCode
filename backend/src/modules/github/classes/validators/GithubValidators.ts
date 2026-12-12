// Validation DTOs for all GitHub endpoints
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from "class-validator";
import { JSONSchema } from "class-validator-jsonschema";

export class ConnectGithubDto {
  @JSONSchema({
    description: "GitHub Personal Access Token (classic with repo scope, or fine-grained)",
    example: "ghp_xxxxxxxxxxxxxxxxxxxx",
  })
  @IsString()
  @MinLength(10)
  token!: string;
}

export class CreateBranchDto {
  @JSONSchema({ description: "New branch name to create", example: "feat/new-ui" })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  branchName!: string;

  @JSONSchema({ description: "Base branch to branch off from (defaults to current workspace branch)", example: "main" })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  fromBranch?: string;
}

export class PushChangesDto {
  @JSONSchema({ description: "Git commit message", example: "feat: update App component" })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  commitMessage!: string;

  @JSONSchema({ description: "Target branch (defaults to workspace linked branch)", example: "feat/new-ui" })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  branch?: string;

  @JSONSchema({ description: "Paths of files in staging area", example: "App.ts" })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  paths?: string[];
}

export class CreateGithubRepoDto {
  @JSONSchema({ description: "Name for the new GitHub repository", example: "synthcode-project" })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  repoName!: string;

  @JSONSchema({ description: "Optional repository description", example: "Created with SynthCode IDE" })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @JSONSchema({ description: "Create as private repository", example: false })
  @IsOptional()
  @IsBoolean()
  isPrivate?: boolean;

  @JSONSchema({ description: "Initial commit message", example: "Initial commit from SynthCode" })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  commitMessage?: string;
}
