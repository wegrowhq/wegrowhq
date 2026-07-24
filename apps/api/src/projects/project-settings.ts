import {
  CUSTOM_FIELD_TYPES,
  WORKFLOW_STATUS_CATEGORIES,
  normalizeProjectSettings,
  type CustomFieldDefinition,
  type CustomFieldType,
  type ProjectSettings,
  type ProjectWorkflowConfig,
  type WorkflowStatus,
  type WorkflowStatusCategory,
} from "@wegrowhq/types";
import { ProjectErrors } from "./project.errors";

const STATUS_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FIELD_KEY_PATTERN = /^[a-z][a-z0-9_]{1,63}$/;
const HEX_COLOR_PATTERN = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function mergeProjectSettings(
  existing: unknown,
  patch: Partial<ProjectSettings>,
): ProjectSettings {
  const current = normalizeProjectSettings(existing);
  return normalizeProjectSettings({
    ...current,
    ...(patch.templateId !== undefined
      ? { templateId: patch.templateId || undefined }
      : {}),
    ...(patch.workflow !== undefined ? { workflow: patch.workflow } : {}),
    ...(patch.customFields !== undefined
      ? { customFields: patch.customFields }
      : {}),
  });
}

export function assertValidProjectSettings(settings: ProjectSettings): void {
  const workflow = settings.workflow;
  if (!workflow?.statuses?.length) {
    throw ProjectErrors.invalidSettings(
      "Workflow must include at least one status",
    );
  }

  assertValidWorkflow(workflow);
  assertValidCustomFields(settings.customFields ?? []);
}

function assertValidWorkflow(workflow: ProjectWorkflowConfig): void {
  const ids = new Set<string>();
  let hasDone = false;

  for (const [index, status] of workflow.statuses.entries()) {
    assertValidStatus(status, index);

    if (ids.has(status.id)) {
      throw ProjectErrors.invalidSettings(
        `Duplicate workflow status id "${status.id}"`,
      );
    }
    ids.add(status.id);

    if (status.category === "DONE") {
      hasDone = true;
    }
  }

  if (!hasDone) {
    throw ProjectErrors.invalidSettings(
      "Workflow must include at least one Done status",
    );
  }
}

function assertValidStatus(status: WorkflowStatus, index: number): void {
  if (!status.id?.trim() || !STATUS_ID_PATTERN.test(status.id)) {
    throw ProjectErrors.invalidSettings(
      `Workflow status ${index + 1} needs a slug id (e.g. in-progress)`,
    );
  }

  if (!status.name?.trim() || status.name.trim().length > 80) {
    throw ProjectErrors.invalidSettings(
      `Workflow status "${status.id}" needs a name (1–80 characters)`,
    );
  }

  if (
    !WORKFLOW_STATUS_CATEGORIES.includes(
      status.category as WorkflowStatusCategory,
    )
  ) {
    throw ProjectErrors.invalidSettings(
      `Workflow status "${status.id}" has an invalid category`,
    );
  }

  if (
    status.color !== undefined &&
    status.color !== "" &&
    !HEX_COLOR_PATTERN.test(status.color)
  ) {
    throw ProjectErrors.invalidSettings(
      `Workflow status "${status.id}" color must be a hex value like #22c55e`,
    );
  }

  if (
    typeof status.sortOrder !== "number" ||
    !Number.isFinite(status.sortOrder)
  ) {
    throw ProjectErrors.invalidSettings(
      `Workflow status "${status.id}" needs a numeric sortOrder`,
    );
  }
}

function assertValidCustomFields(fields: CustomFieldDefinition[]): void {
  const keys = new Set<string>();
  const ids = new Set<string>();

  for (const [index, field] of fields.entries()) {
    if (!field.id?.trim()) {
      throw ProjectErrors.invalidSettings(
        `Custom field ${index + 1} needs an id`,
      );
    }
    if (ids.has(field.id)) {
      throw ProjectErrors.invalidSettings(
        `Duplicate custom field id "${field.id}"`,
      );
    }
    ids.add(field.id);

    if (!field.key || !FIELD_KEY_PATTERN.test(field.key)) {
      throw ProjectErrors.invalidSettings(
        `Custom field "${field.id}" key must be snake_case (2–64 chars)`,
      );
    }
    if (keys.has(field.key)) {
      throw ProjectErrors.invalidSettings(
        `Duplicate custom field key "${field.key}"`,
      );
    }
    keys.add(field.key);

    if (!field.name?.trim() || field.name.trim().length > 80) {
      throw ProjectErrors.invalidSettings(
        `Custom field "${field.key}" needs a name (1–80 characters)`,
      );
    }

    if (!CUSTOM_FIELD_TYPES.includes(field.type as CustomFieldType)) {
      throw ProjectErrors.invalidSettings(
        `Custom field "${field.key}" has an invalid type`,
      );
    }

    if (field.type === "SELECT") {
      const options = field.options ?? [];
      if (options.length === 0) {
        throw ProjectErrors.invalidSettings(
          `Custom field "${field.key}" (SELECT) needs at least one option`,
        );
      }
      if (options.some((option) => !option.trim() || option.length > 80)) {
        throw ProjectErrors.invalidSettings(
          `Custom field "${field.key}" options must be 1–80 characters`,
        );
      }
    }
  }
}
