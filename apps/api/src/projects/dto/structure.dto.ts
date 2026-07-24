import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

const PLANNING_STATUSES = [
  "PLANNED",
  "IN_PROGRESS",
  "DONE",
  "CANCELLED",
] as const;

const RELEASE_STATUSES = ["PLANNED", "RELEASED", "CANCELLED"] as const;

export class CreatePlanningItemDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsIn(PLANNING_STATUSES)
  status?: (typeof PLANNING_STATUSES)[number];
}

export class UpdatePlanningItemDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @IsOptional()
  @IsIn(PLANNING_STATUSES)
  status?: (typeof PLANNING_STATUSES)[number];

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class CreateMilestoneDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string | null;

  @IsOptional()
  @IsIn(PLANNING_STATUSES)
  status?: (typeof PLANNING_STATUSES)[number];
}

export class UpdateMilestoneDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @IsOptional()
  @IsDateString()
  dueDate?: string | null;

  @IsOptional()
  @IsIn(PLANNING_STATUSES)
  status?: (typeof PLANNING_STATUSES)[number];

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class CreateReleaseDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  version?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsIn(RELEASE_STATUSES)
  status?: (typeof RELEASE_STATUSES)[number];

  @IsOptional()
  @IsDateString()
  releasedAt?: string | null;
}

export class UpdateReleaseDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  version?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @IsOptional()
  @IsIn(RELEASE_STATUSES)
  status?: (typeof RELEASE_STATUSES)[number];

  @IsOptional()
  @IsDateString()
  releasedAt?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class CreateComponentDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;
}

export class UpdateComponentDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
