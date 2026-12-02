import { ObjectId } from "mongodb";

export type AuthTokenPurpose = 'email_verification' | 'password_reset';

export enum UserRole {
  ADMIN = "admin",
  USER = "user",
}

export type SourceType = 'blank' | 'template' | 'upload';
export type CategoryType = 'frontend' | 'backend' | 'fullstack'
export interface IUser {
  _id?: ObjectId | null;
  email: string;
  password: string;
  username: string;
  verified: boolean;
  role: UserRole;
  isBlocked: boolean;
  otpHash?: string | null;
  otpExpiry?:Date | null;
}

export interface AuthSessionRecord {
  _id?: ObjectId;
  userId: ObjectId | null;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
  revokedAt?: Date;
}

export interface AuthTokenRecord {
  _id?: ObjectId;
  userId: ObjectId | null;
  tokenHash: string;
  purpose: AuthTokenPurpose;
  expiresAt: Date;
  createdAt: Date;
  usedAt?: Date;
}


export interface Workspaces {
  _id?: ObjectId | null;
  ownerId: ObjectId | null;
  name: string;
  description?: string;
  source? : SourceType;
  templateId: string | null;
  category: CategoryType | null;
  fileCount: number;
  totalBytes: number;
  createdAt: Date;
  updatedAt: Date;
}


export interface WorkspaceFile {
  _id?: ObjectId | null;
  workspaceId: ObjectId | null;
  ownerId: ObjectId | null;
  filePath: string;
  fileLanguage: string;
  fileContent: string;
  sizeBytes: number;
  updatedAt: Date;
}
