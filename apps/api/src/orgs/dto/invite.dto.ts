import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MinLength,
} from "class-validator";

const INVITE_ROLES = [
  "ADMIN",
  "PROJECT_MANAGER",
  "DEVELOPER",
  "QA_ENGINEER",
  "VIEWER",
] as const;

export class CreateOrganizationInviteDto {
  @IsEmail()
  email!: string;

  @IsOptional()
  @IsIn(INVITE_ROLES)
  role?: (typeof INVITE_ROLES)[number];
}

export class AcceptOrganizationInviteDto {
  @IsString()
  @MinLength(16)
  token!: string;
}
