/** Blueprint applied when creating a project from a template. */
import type {
  CustomFieldDefinition,
  ProjectWorkflowConfig,
} from "./project";

export interface ProjectTemplateItem {
  name: string;
  description?: string;
}

export interface ProjectTemplateMilestoneItem extends ProjectTemplateItem {
  /** Days from creation date for the milestone due date. */
  dueOffsetDays?: number;
}

export interface ProjectTemplateReleaseItem extends ProjectTemplateItem {
  version?: string;
}

export interface ProjectTemplateDefinition {
  id: string;
  name: string;
  description: string;
  epics: ProjectTemplateItem[];
  milestones: ProjectTemplateMilestoneItem[];
  releases: ProjectTemplateReleaseItem[];
  components: ProjectTemplateItem[];
  /** Optional workflow override; defaults to the standard software workflow. */
  workflow?: ProjectWorkflowConfig;
  /** Optional custom field definitions seeded into project settings. */
  customFields?: CustomFieldDefinition[];
}

export interface ProjectTemplateView {
  id: string;
  name: string;
  description: string;
  epicCount: number;
  milestoneCount: number;
  releaseCount: number;
  componentCount: number;
  builtin: boolean;
}

const SOFTWARE_WORKFLOW: ProjectWorkflowConfig = {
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

const BUG_TRACKER_WORKFLOW: ProjectWorkflowConfig = {
  statuses: [
    {
      id: "new",
      name: "New",
      category: "TODO",
      color: "#9ca3af",
      sortOrder: 0,
    },
    {
      id: "triaged",
      name: "Triaged",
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
      id: "verified",
      name: "Verified",
      category: "IN_PROGRESS",
      color: "#8b5cf6",
      sortOrder: 3,
    },
    {
      id: "closed",
      name: "Closed",
      category: "DONE",
      color: "#22c55e",
      sortOrder: 4,
    },
  ],
};

const MARKETING_WORKFLOW: ProjectWorkflowConfig = {
  statuses: [
    {
      id: "idea",
      name: "Idea",
      category: "TODO",
      color: "#9ca3af",
      sortOrder: 0,
    },
    {
      id: "planned",
      name: "Planned",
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
      id: "live",
      name: "Live",
      category: "IN_PROGRESS",
      color: "#8b5cf6",
      sortOrder: 3,
    },
    {
      id: "complete",
      name: "Complete",
      category: "DONE",
      color: "#22c55e",
      sortOrder: 4,
    },
  ],
};

export const BUILTIN_PROJECT_TEMPLATES: readonly ProjectTemplateDefinition[] = [
  {
    id: "blank",
    name: "Blank",
    description: "Start empty — add structure yourself.",
    epics: [],
    milestones: [],
    releases: [],
    components: [],
  },
  {
    id: "software-product",
    name: "Software product",
    description:
      "Product delivery starter with MVP/launch epics, milestones, a first release, and platform components.",
    epics: [
      { name: "MVP", description: "Minimum viable product scope" },
      {
        name: "Launch readiness",
        description: "Hardening, docs, and go-live prep",
      },
    ],
    milestones: [
      { name: "Alpha", dueOffsetDays: 30 },
      { name: "General availability", dueOffsetDays: 90 },
    ],
    releases: [{ name: "v1.0", version: "1.0.0" }],
    components: [
      { name: "API", description: "Backend services" },
      { name: "Web", description: "Customer-facing web app" },
      { name: "Mobile", description: "Native or mobile web" },
    ],
    workflow: SOFTWARE_WORKFLOW,
    customFields: [
      {
        id: "story-points",
        key: "story_points",
        name: "Story points",
        type: "NUMBER",
      },
      {
        id: "priority",
        key: "priority",
        name: "Priority",
        type: "SELECT",
        options: ["Lowest", "Low", "Medium", "High", "Highest"],
      },
    ],
  },
  {
    id: "bug-tracker",
    name: "Bug tracker",
    description:
      "Quality-focused setup with triage epic and platform components.",
    epics: [
      { name: "Quality backlog", description: "Defects and reliability work" },
    ],
    milestones: [{ name: "Next release freeze", dueOffsetDays: 14 }],
    releases: [],
    components: [
      { name: "Frontend" },
      { name: "Backend" },
      { name: "Infrastructure" },
    ],
    workflow: BUG_TRACKER_WORKFLOW,
    customFields: [
      {
        id: "severity",
        key: "severity",
        name: "Severity",
        type: "SELECT",
        required: true,
        options: ["S1", "S2", "S3", "S4"],
      },
      {
        id: "environment",
        key: "environment",
        name: "Environment",
        type: "SELECT",
        options: ["Production", "Staging", "Development"],
      },
    ],
  },
  {
    id: "marketing-campaign",
    name: "Marketing campaign",
    description:
      "Campaign planning with awareness/conversion epics and channel components.",
    epics: [{ name: "Awareness" }, { name: "Conversion" }],
    milestones: [
      { name: "Campaign kickoff", dueOffsetDays: 7 },
      { name: "Campaign end", dueOffsetDays: 60 },
    ],
    releases: [],
    components: [
      { name: "Email" },
      { name: "Social" },
      { name: "Landing page" },
    ],
    workflow: MARKETING_WORKFLOW,
    customFields: [
      {
        id: "channel",
        key: "channel",
        name: "Channel",
        type: "SELECT",
        options: ["Email", "Social", "Paid", "Organic"],
      },
      {
        id: "target-date",
        key: "target_date",
        name: "Target date",
        type: "DATE",
      },
    ],
  },
] as const;

export function getBuiltinProjectTemplate(
  id: string,
): ProjectTemplateDefinition | undefined {
  return BUILTIN_PROJECT_TEMPLATES.find((template) => template.id === id);
}

export function toProjectTemplateView(
  template: ProjectTemplateDefinition,
  builtin = true,
): ProjectTemplateView {
  return {
    id: template.id,
    name: template.name,
    description: template.description,
    epicCount: template.epics.length,
    milestoneCount: template.milestones.length,
    releaseCount: template.releases.length,
    componentCount: template.components.length,
    builtin,
  };
}
