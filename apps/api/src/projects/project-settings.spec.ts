import {
  DEFAULT_PROJECT_WORKFLOW,
  ProjectErrorCode,
  defaultProjectSettings,
  normalizeProjectSettings,
} from "@wegrowhq/types";
import {
  assertValidProjectSettings,
  mergeProjectSettings,
} from "./project-settings";

describe("project settings", () => {
  it("normalizes empty settings to defaults", () => {
    const settings = normalizeProjectSettings({});
    expect(settings.workflow?.statuses.length).toBe(
      DEFAULT_PROJECT_WORKFLOW.statuses.length,
    );
    expect(settings.customFields).toEqual([]);
  });

  it("merges workflow patches without dropping custom fields", () => {
    const existing = defaultProjectSettings({
      customFields: [
        {
          id: "cf1",
          key: "priority",
          name: "Priority",
          type: "SELECT",
          options: ["Low", "High"],
        },
      ],
    });

    const merged = mergeProjectSettings(existing, {
      workflow: {
        statuses: [
          {
            id: "todo",
            name: "Todo",
            category: "TODO",
            sortOrder: 0,
          },
          {
            id: "done",
            name: "Done",
            category: "DONE",
            sortOrder: 1,
          },
        ],
      },
    });

    expect(merged.customFields).toHaveLength(1);
    expect(merged.workflow?.statuses.map((status) => status.id)).toEqual([
      "todo",
      "done",
    ]);
  });

  it("rejects workflows without a done status", () => {
    expect(() =>
      assertValidProjectSettings({
        workflow: {
          statuses: [
            {
              id: "todo",
              name: "Todo",
              category: "TODO",
              sortOrder: 0,
            },
          ],
        },
        customFields: [],
      }),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: ProjectErrorCode.INVALID_SETTINGS,
        }),
      }),
    );
  });

  it("rejects select fields without options", () => {
    expect(() =>
      assertValidProjectSettings({
        workflow: DEFAULT_PROJECT_WORKFLOW,
        customFields: [
          {
            id: "cf1",
            key: "priority",
            name: "Priority",
            type: "SELECT",
            options: [],
          },
        ],
      }),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: ProjectErrorCode.INVALID_SETTINGS,
        }),
      }),
    );
  });
});
