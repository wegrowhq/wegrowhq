import {
  ArrayUnique,
  IsArray,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

const ISSUE_TYPES = [
  "TASK",
  "BUG",
  "STORY",
  "IMPROVEMENT",
  "RESEARCH",
  "EPIC",
] as const;

const ISSUE_PRIORITIES = [
  "LOWEST",
  "LOW",
  "MEDIUM",
  "HIGH",
  "HIGHEST",
] as const;

export class CreateIssueDto {
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  title!: string;

  @IsOptional()
  @IsIn(ISSUE_TYPES)
  type?: (typeof ISSUE_TYPES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(50_000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  statusId?: string;

  @IsOptional()
  @IsIn(ISSUE_PRIORITIES)
  priority?: (typeof ISSUE_PRIORITIES)[number];

  @IsOptional()
  @IsString()
  assigneeId?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  estimateHours?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  storyPoints?: number | null;

  @IsOptional()
  @IsString()
  epicId?: string | null;

  @IsOptional()
  @IsString()
  milestoneId?: string | null;

  @IsOptional()
  @IsString()
  componentId?: string | null;

  @IsOptional()
  @IsString()
  releaseId?: string | null;

  @IsOptional()
  @IsString()
  parentIssueId?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  labelIds?: string[];

  @IsOptional()
  @IsObject()
  customFields?: Record<string, unknown>;
}

export class UpdateIssueDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  title?: string;

  @IsOptional()
  @IsIn(ISSUE_TYPES)
  type?: (typeof ISSUE_TYPES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(50_000)
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  statusId?: string;

  @IsOptional()
  @IsIn(ISSUE_PRIORITIES)
  priority?: (typeof ISSUE_PRIORITIES)[number];

  @IsOptional()
  @IsString()
  assigneeId?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  estimateHours?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  storyPoints?: number | null;

  @IsOptional()
  @IsString()
  epicId?: string | null;

  @IsOptional()
  @IsString()
  milestoneId?: string | null;

  @IsOptional()
  @IsString()
  componentId?: string | null;

  @IsOptional()
  @IsString()
  releaseId?: string | null;

  @IsOptional()
  @IsString()
  parentIssueId?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  labelIds?: string[];

  @IsOptional()
  @IsObject()
  customFields?: Record<string, unknown>;
}

export class CreateIssueDependencyDto {
  @IsString()
  @MinLength(1)
  blockerIssueId!: string;
}

export class CreateIssueLabelDto {
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name!: string;

  @IsOptional()
  @IsString()
  @Matches(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/)
  color?: string;
}

export class UpdateIssueLabelDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name?: string;

  @IsOptional()
  @IsString()
  @Matches(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/)
  color?: string;
}
