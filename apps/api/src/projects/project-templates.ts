import {
  BUILTIN_PROJECT_TEMPLATES,
  getBuiltinProjectTemplate,
  toProjectTemplateView,
  type ProjectTemplateDefinition,
  type ProjectTemplateView,
} from "@wegrowhq/types";
import { ProjectErrors } from "./project.errors";

export function listBuiltinProjectTemplates(): ProjectTemplateView[] {
  return BUILTIN_PROJECT_TEMPLATES.map((template) =>
    toProjectTemplateView(template, true),
  );
}

export function resolveProjectTemplate(
  templateId: string,
): ProjectTemplateDefinition {
  const template = getBuiltinProjectTemplate(templateId);
  if (!template) {
    throw ProjectErrors.templateNotFound();
  }
  return template;
}
