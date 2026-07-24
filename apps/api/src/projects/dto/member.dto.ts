import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
} from "class-validator";

const PROJECT_MEMBER_ROLES = [
  "ADMIN",
  "PROJECT_MANAGER",
  "DEVELOPER",
  "QA_ENGINEER",
  "VIEWER",
] as const;

export class AddProjectMemberDto {
  @IsString()
  userId!: string;

  @IsOptional()
  @IsIn(PROJECT_MEMBER_ROLES)
  role?: (typeof PROJECT_MEMBER_ROLES)[number];

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  permissionOverrides?: string[];
}

export class UpdateProjectMemberDto {
  @IsOptional()
  @IsIn(PROJECT_MEMBER_ROLES)
  role?: (typeof PROJECT_MEMBER_ROLES)[number];

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  permissionOverrides?: string[];
}
