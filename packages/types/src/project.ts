import type { Role } from "./auth";

export type ProjectStatus = "ACTIVE" | "ON_HOLD" | "ARCHIVED";

export type WorkflowStatusCategory = "TODO" | "IN_PROGRESS" | "DONE";

export interface WorkflowStatus {
  id: string;
  name: string;
  category: WorkflowStatusCategory;
  /** Optional hex color for board columns. */
  color?: string;
  sortOrder: number;
}

export interface ProjectWorkflowConfig {
  statuses: WorkflowStatus[];
}

export type CustomFieldType =
  | "TEXT"
  | "NUMBER"
  | "SELECT"
  | "DATE"
  | "CHECKBOX";

export interface CustomFieldDefinition {
  id: string;
  /** Stable machine key (lowercase slug). */
  key: string;
  name: string;
  type: CustomFieldType;
  required?: boolean;
  description?: string;
  /** Required when type is SELECT. */
  options?: string[];
}

export interface ProjectSettings {
  templateId?: string;
  workflow?: ProjectWorkflowConfig;
  customFields?: CustomFieldDefinition[];
}

export const WORKFLOW_STATUS_CATEGORIES: readonly WorkflowStatusCategory[] = [
  "TODO",
  "IN_PROGRESS",
  "DONE",
] as const;

export const CUSTOM_FIELD_TYPES: readonly CustomFieldType[] = [
  "TEXT",
  "NUMBER",
  "SELECT",
  "DATE",
  "CHECKBOX",
] as const;

/** Default issue workflow used for blank projects and as a fallback. */
export const DEFAULT_PROJECT_WORKFLOW: ProjectWorkflowConfig = {
  statuses: [
    {
      id: "backlog",
      name: "Backlog",
      category: "TODO",
      color: "#9ca3af",
      sortOrder: 0,
    },
    {
      id: "ready",
      name: "Ready",
      category: "TODO",
      color: "#60a5fa",
      sortOrder: 1,
    },
    {
      id: "in-progress",
      name: "In progress",
      category: "IN_PROGRESS",
      color: "#f59e0b",
      sortOrder: 2,
    },
    {
      id: "in-review",
      name: "In review",
      category: "IN_PROGRESS",
      color: "#8b5cf6",
      sortOrder: 3,
    },
    {
      id: "done",
      name: "Done",
      category: "DONE",
      color: "#22c55e",
      sortOrder: 4,
    },
  ],
};

export function defaultProjectSettings(
  overrides: Partial<ProjectSettings> = {},
): ProjectSettings {
  return {
    workflow: overrides.workflow ?? DEFAULT_PROJECT_WORKFLOW,
    customFields: overrides.customFields ?? [],
    ...(overrides.templateId ? { templateId: overrides.templateId } : {}),
  };
}

export function normalizeProjectSettings(raw: unknown): ProjectSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return defaultProjectSettings();
  }

  const record = raw as Record<string, unknown>;
  const templateId =
    typeof record.templateId === "string" && record.templateId.trim()
      ? record.templateId.trim()
      : undefined;

  const workflow = normalizeWorkflow(record.workflow);
  const customFields = normalizeCustomFields(record.customFields);

  return defaultProjectSettings({
    templateId,
    workflow,
    customFields,
  });
}

function normalizeWorkflow(raw: unknown): ProjectWorkflowConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return DEFAULT_PROJECT_WORKFLOW;
  }

  const statusesRaw = (raw as { statuses?: unknown }).statuses;
  if (!Array.isArray(statusesRaw) || statusesRaw.length === 0) {
    return DEFAULT_PROJECT_WORKFLOW;
  }

  const statuses: WorkflowStatus[] = [];
  for (const [index, item] of statusesRaw.entries()) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    const id = typeof row.id === "string" ? row.id.trim() : "";
    const name = typeof row.name === "string" ? row.name.trim() : "";
    const category = row.category;
    if (
      !id ||
      !name ||
      (category !== "TODO" &&
        category !== "IN_PROGRESS" &&
        category !== "DONE")
    ) {
      continue;
    }
    statuses.push({
      id,
      name,
      category,
      color: typeof row.color === "string" ? row.color : undefined,
      sortOrder:
        typeof row.sortOrder === "number" && Number.isFinite(row.sortOrder)
          ? row.sortOrder
          : index,
    });
  }

  return statuses.length > 0
    ? { statuses: statuses.sort((a, b) => a.sortOrder - b.sortOrder) }
    : DEFAULT_PROJECT_WORKFLOW;
}

function normalizeCustomFields(raw: unknown): CustomFieldDefinition[] {
  if (!Array.isArray(raw)) return [];

  const fields: CustomFieldDefinition[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    const id = typeof row.id === "string" ? row.id.trim() : "";
    const key = typeof row.key === "string" ? row.key.trim() : "";
    const name = typeof row.name === "string" ? row.name.trim() : "";
    const type = row.type;
    if (
      !id ||
      !key ||
      !name ||
      (type !== "TEXT" &&
        type !== "NUMBER" &&
        type !== "SELECT" &&
        type !== "DATE" &&
        type !== "CHECKBOX")
    ) {
      continue;
    }
    fields.push({
      id,
      key,
      name,
      type,
      required: row.required === true,
      description:
        typeof row.description === "string" ? row.description : undefined,
      options: Array.isArray(row.options)
        ? row.options.filter(
            (option): option is string =>
              typeof option === "string" && option.trim().length > 0,
          )
        : undefined,
    });
  }

  return fields;
}

export interface ProjectSummary {
  id: string;
  organizationId: string;
  workspaceId: string;
  name: string;
  key: string;
  slug: string;
  description: string | null;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDetail extends ProjectSummary {
  settings: ProjectSettings;
  workspaceName: string;
  workspaceSlug: string;
  createdById: string | null;
}

export interface CreateProjectRequest {
  name: string;
  /** Short uppercase key (2–10 chars). Derived from name when omitted. */
  key?: string;
  slug?: string;
  description?: string;
  /** Defaults to the organization's default workspace. */
  workspaceId?: string;
  /** Built-in or org template id to apply after create. */
  templateId?: string;
}

export interface UpdateProjectRequest {
  name?: string;
  slug?: string;
  description?: string | null;
  status?: ProjectStatus;
  settings?: ProjectSettings;
  workspaceId?: string;
}

export type PlanningStatus = "PLANNED" | "IN_PROGRESS" | "DONE" | "CANCELLED";
export type ReleaseStatus = "PLANNED" | "RELEASED" | "CANCELLED";

export interface ProjectEpicView {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  status: PlanningStatus;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMilestoneView {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  dueDate: string | null;
  status: PlanningStatus;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectReleaseView {
  id: string;
  projectId: string;
  name: string;
  version: string | null;
  description: string | null;
  status: ReleaseStatus;
  releasedAt: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectComponentView {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectStructureView {
  epics: ProjectEpicView[];
  milestones: ProjectMilestoneView[];
  releases: ProjectReleaseView[];
  components: ProjectComponentView[];
}

export interface CreatePlanningItemRequest {
  name: string;
  description?: string;
  status?: PlanningStatus;
}

export interface UpdatePlanningItemRequest {
  name?: string;
  description?: string | null;
  status?: PlanningStatus;
  sortOrder?: number;
}

export interface CreateMilestoneRequest {
  name: string;
  description?: string;
  dueDate?: string | null;
  status?: PlanningStatus;
}

export interface UpdateMilestoneRequest {
  name?: string;
  description?: string | null;
  dueDate?: string | null;
  status?: PlanningStatus;
  sortOrder?: number;
}

export interface CreateReleaseRequest {
  name: string;
  version?: string;
  description?: string;
  status?: ReleaseStatus;
  releasedAt?: string | null;
}

export interface UpdateReleaseRequest {
  name?: string;
  version?: string | null;
  description?: string | null;
  status?: ReleaseStatus;
  releasedAt?: string | null;
  sortOrder?: number;
}

export interface CreateComponentRequest {
  name: string;
  description?: string;
}

export interface UpdateComponentRequest {
  name?: string;
  description?: string | null;
  sortOrder?: number;
}

/** Roles assignable at the project level (org OWNER is org-only). */
export type ProjectMemberRole = Exclude<Role, "OWNER">;

export interface ProjectMemberView {
  id: string;
  projectId: string;
  userId: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  role: ProjectMemberRole;
  permissionOverrides: string[];
  createdAt: string;
}

export interface AddProjectMemberRequest {
  userId: string;
  role?: ProjectMemberRole;
  permissionOverrides?: string[];
}

export interface UpdateProjectMemberRequest {
  role?: ProjectMemberRole;
  permissionOverrides?: string[];
}
