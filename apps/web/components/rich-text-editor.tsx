"use client";

import Mention from "@tiptap/extension-mention";
import {
  EditorContent,
  ReactRenderer,
  useEditor,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import type { SuggestionOptions, SuggestionProps } from "@tiptap/suggestion";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
  type HTMLAttributes,
} from "react";
import tippy, { type Instance as TippyInstance } from "tippy.js";
import "tippy.js/dist/tippy.css";

export type MentionableUser = {
  id: string;
  label: string;
};

type MentionListProps = {
  items: MentionableUser[];
  command: (item: MentionableUser) => void;
};

type MentionListRef = {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
};

const MentionList = forwardRef<MentionListRef, MentionListProps>(
  function MentionList({ items, command }, ref) {
    const [selectedIndex, setSelectedIndex] = useState(0);
    const activeIndex =
      items.length === 0 ? 0 : Math.min(selectedIndex, items.length - 1);

    useImperativeHandle(ref, () => ({
      onKeyDown: ({ event }) => {
        if (items.length === 0) return false;
        if (event.key === "ArrowUp") {
          setSelectedIndex(
            (index) => (index + items.length - 1) % items.length,
          );
          return true;
        }
        if (event.key === "ArrowDown") {
          setSelectedIndex((index) => (index + 1) % items.length);
          return true;
        }
        if (event.key === "Enter") {
          const item = items[activeIndex];
          if (item) command(item);
          return true;
        }
        return false;
      },
    }));

    if (items.length === 0) {
      return (
        <div className="rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm text-ink-muted shadow-md">
          No matches
        </div>
      );
    }

    return (
      <div className="max-h-48 overflow-auto rounded-lg border border-[var(--border)] bg-white py-1 shadow-md">
        {items.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className={`block w-full px-3 py-1.5 text-left text-sm ${
              index === activeIndex
                ? "bg-accent-soft text-accent"
                : "text-ink hover:bg-[var(--bg-muted,#f9fafb)]"
            }`}
            onClick={() => command(item)}
          >
            @{item.label}
          </button>
        ))}
      </div>
    );
  },
);

function createMentionSuggestion(
  users: MentionableUser[],
): Omit<SuggestionOptions<MentionableUser>, "editor"> {
  return {
    char: "@",
    items: ({ query }) => {
      const q = query.toLowerCase();
      return users
        .filter((user) => user.label.toLowerCase().includes(q))
        .slice(0, 8);
    },
    render: () => {
      let component: ReactRenderer<MentionListRef> | null = null;
      let popup: TippyInstance[] | null = null;

      return {
        onStart: (props: SuggestionProps<MentionableUser>) => {
          component = new ReactRenderer(MentionList, {
            props: {
              items: props.items,
              command: (item: MentionableUser) => {
                props.command({ id: item.id, label: item.label });
              },
            },
            editor: props.editor,
          });

          if (!props.clientRect) return;

          popup = tippy("body", {
            getReferenceClientRect: props.clientRect as () => DOMRect,
            appendTo: () => document.body,
            content: component.element,
            showOnCreate: true,
            interactive: true,
            trigger: "manual",
            placement: "bottom-start",
          });
        },
        onUpdate: (props: SuggestionProps<MentionableUser>) => {
          component?.updateProps({
            items: props.items,
            command: (item: MentionableUser) => {
              props.command({ id: item.id, label: item.label });
            },
          });
          if (props.clientRect) {
            popup?.[0]?.setProps({
              getReferenceClientRect: props.clientRect as () => DOMRect,
            });
          }
        },
        onKeyDown: (props) => {
          if (props.event.key === "Escape") {
            popup?.[0]?.hide();
            return true;
          }
          return component?.ref?.onKeyDown(props) ?? false;
        },
        onExit: () => {
          popup?.[0]?.destroy();
          component?.destroy();
        },
      };
    },
  };
}

export function RichTextEditor({
  value,
  onChange,
  mentionUsers = [],
  placeholder = "Write something…",
  label,
  className,
}: {
  value: string;
  onChange: (html: string, mentionedUserIds: string[]) => void;
  mentionUsers?: MentionableUser[];
  placeholder?: string;
  label?: string;
  className?: string;
}) {
  const mentionUsersKey = useMemo(
    () => mentionUsers.map((user) => user.id).join(","),
    [mentionUsers],
  );

  const editor = useEditor(
    {
      immediatelyRender: false,
      extensions: [
        StarterKit.configure({
          heading: { levels: [2, 3] },
        }),
        Mention.configure({
          HTMLAttributes: {
            class: "mention",
          },
          suggestion: createMentionSuggestion(mentionUsers),
        }),
      ],
      content: value || "",
      editorProps: {
        attributes: {
          class:
            "prose-editor min-h-28 max-w-none px-3 py-2 text-sm text-ink outline-none",
          "data-placeholder": placeholder,
        },
      },
      onUpdate: ({ editor: current }) => {
        const html = current.getHTML();
        const mentionedUserIds = extractMentionIds(html);
        onChange(isEmptyDoc(html) ? "" : html, mentionedUserIds);
      },
    },
    [mentionUsersKey],
  );

  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    if (value !== current && !(isEmptyDoc(value) && isEmptyDoc(current))) {
      editor.commands.setContent(value || "", { emitUpdate: false });
    }
  }, [editor, value]);

  return (
    <div className={className}>
      {label ? (
        <span className="mb-1.5 block text-sm font-medium text-ink">
          {label}
        </span>
      ) : null}
      <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-white focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
        {editor ? (
          <div className="flex flex-wrap gap-1 border-b border-[var(--border)] px-2 py-1.5">
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleBold().run()}
              active={editor.isActive("bold")}
            >
              Bold
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleItalic().run()}
              active={editor.isActive("italic")}
            >
              Italic
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              active={editor.isActive("bulletList")}
            >
              List
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              active={editor.isActive("orderedList")}
            >
              Numbered
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleCodeBlock().run()}
              active={editor.isActive("codeBlock")}
            >
              Code
            </ToolbarButton>
          </div>
        ) : null}
        <EditorContent editor={editor} />
      </div>
      {mentionUsers.length > 0 ? (
        <p className="mt-1 text-xs text-ink-subtle">Type @ to mention someone</p>
      ) : null}
    </div>
  );
}

function ToolbarButton({
  active,
  children,
  ...props
}: HTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      className={`rounded px-2 py-1 text-xs font-medium ${
        active
          ? "bg-accent-soft text-accent"
          : "text-ink-muted hover:bg-[var(--bg-muted,#f9fafb)] hover:text-ink"
      }`}
      {...props}
    >
      {children}
    </button>
  );
}

export function RichTextViewer({ html }: { html: string }) {
  const [safe, setSafe] = useState("");

  useEffect(() => {
    let cancelled = false;
    void import("isomorphic-dompurify").then((mod) => {
      if (cancelled) return;
      setSafe(
        mod.default.sanitize(html || "", {
          USE_PROFILES: { html: true },
        }),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [html]);

  if (!html || isEmptyDoc(html)) {
    return null;
  }

  return (
    <div
      className="prose-viewer text-sm text-ink"
      dangerouslySetInnerHTML={{ __html: safe }}
    />
  );
}

export function extractMentionIds(html: string): string[] {
  const ids = new Set<string>();
  const regex = /data-id="([^"]+)"/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    if (match[1]) ids.add(match[1]);
  }
  return [...ids];
}

export function isEmptyDoc(html: string): boolean {
  const text = html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .trim();
  return text.length === 0;
}
