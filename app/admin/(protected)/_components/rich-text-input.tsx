"use client";

import { useState } from "react";
import { Extension } from "@tiptap/core";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { FontSize, TextStyle } from "@tiptap/extension-text-style";
import { cleanRichDoc, FONT_SIZES, FONT_WEIGHTS } from "@/lib/content/rich-text";

/** Font weight as a text style, like the font size. */
const FontWeight = Extension.create({
  name: "fontWeight",
  addGlobalAttributes() {
    return [
      {
        types: ["textStyle"],
        attributes: {
          fontWeight: {
            default: null,
            parseHTML: (element) => element.style.fontWeight || null,
            renderHTML: (attributes) => (attributes.fontWeight ? { style: `font-weight: ${attributes.fontWeight}` } : {}),
          },
        },
      },
    ];
  },
});

function Button({ active, label, onClick, children }: { active?: boolean; label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      className={`admin-rte-button${active ? " is-active" : ""}`}
      aria-label={label}
      aria-pressed={active}
      title={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/**
 * Word-processor style editor: paragraphs and headings, size, weight, bold,
 * italic, underline, lists, quotes and links. Submitted as a cleaned JSON
 * document through a hidden input.
 */
export function RichTextInput({ name, id, defaultValue }: { name: string; id: string; defaultValue: string }) {
  const [value, setValue] = useState(() => {
    try {
      return JSON.stringify(cleanRichDoc(JSON.parse(defaultValue || "null")));
    } catch {
      return "null";
    }
  });

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, code: false, codeBlock: false, link: { openOnClick: false, autolink: true } }),
      TextStyle,
      FontSize,
      FontWeight,
    ],
    content: (() => {
      try {
        return cleanRichDoc(JSON.parse(defaultValue || "null")) ?? "";
      } catch {
        return "";
      }
    })(),
    editorProps: { attributes: { id, class: "admin-rte-content rich-content", "aria-label": "Content", "aria-multiline": "true", role: "textbox" } },
    onUpdate: ({ editor: current }) => setValue(JSON.stringify(cleanRichDoc(current.getJSON()))),
  });

  const state = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      current
        ? {
            block: current.isActive("heading", { level: 2 }) ? "h2" : current.isActive("heading", { level: 3 }) ? "h3" : "p",
            size: String(current.getAttributes("textStyle").fontSize ?? ""),
            weight: String(current.getAttributes("textStyle").fontWeight ?? ""),
            bold: current.isActive("bold"),
            italic: current.isActive("italic"),
            underline: current.isActive("underline"),
            strike: current.isActive("strike"),
            bullet: current.isActive("bulletList"),
            ordered: current.isActive("orderedList"),
            quote: current.isActive("blockquote"),
            link: current.isActive("link"),
          }
        : null,
  });

  const chain = () => editor!.chain().focus();
  function setLink() {
    const previous = String(editor?.getAttributes("link").href ?? "");
    const href = window.prompt("Link address (https://…, /page or mailto:)", previous);
    if (href === null) return;
    if (!href.trim()) chain().extendMarkRange("link").unsetLink().run();
    else if (/^(https?:\/\/|mailto:|\/(?!\/)|#)/i.test(href.trim())) chain().extendMarkRange("link").setLink({ href: href.trim() }).run();
    else window.alert("Use a full link starting with https://, a site page like /contact, or mailto:");
  }

  return (
    <div className="admin-rte">
      <input type="hidden" name={name} value={value} />
      <div className="admin-rte-toolbar" role="toolbar" aria-label="Text formatting">
        <select
          className="admin-input"
          aria-label="Text type"
          value={state?.block ?? "p"}
          disabled={!editor}
          onChange={(event) => {
            const next = event.target.value;
            if (next === "p") chain().setParagraph().run();
            else chain().setHeading({ level: next === "h3" ? 3 : 2 }).run();
          }}
        >
          <option value="p">Paragraph</option>
          <option value="h2">Heading</option>
          <option value="h3">Subheading</option>
        </select>
        <select
          className="admin-input"
          aria-label="Font size"
          value={state?.size ?? ""}
          disabled={!editor}
          onChange={(event) => (event.target.value ? chain().setFontSize(event.target.value).run() : chain().unsetFontSize().run())}
        >
          <option value="">Size</option>
          {FONT_SIZES.map((size) => (
            <option key={size.value} value={size.value}>{`${size.label} (${size.value})`}</option>
          ))}
        </select>
        <select
          className="admin-input"
          aria-label="Font weight"
          value={state?.weight ?? ""}
          disabled={!editor}
          onChange={(event) =>
            chain()
              .setMark("textStyle", { fontWeight: event.target.value || null })
              .removeEmptyTextStyle()
              .run()
          }
        >
          <option value="">Weight</option>
          {FONT_WEIGHTS.map((weight) => (
            <option key={weight.value} value={weight.value}>{weight.label}</option>
          ))}
        </select>
        <span className="admin-rte-divider" aria-hidden="true" />
        <Button label="Bold" active={state?.bold} onClick={() => chain().toggleBold().run()}><b>B</b></Button>
        <Button label="Italic" active={state?.italic} onClick={() => chain().toggleItalic().run()}><i>I</i></Button>
        <Button label="Underline" active={state?.underline} onClick={() => chain().toggleUnderline().run()}><u>U</u></Button>
        <Button label="Strikethrough" active={state?.strike} onClick={() => chain().toggleStrike().run()}><s>S</s></Button>
        <span className="admin-rte-divider" aria-hidden="true" />
        <Button label="Bulleted list" active={state?.bullet} onClick={() => chain().toggleBulletList().run()}>• List</Button>
        <Button label="Numbered list" active={state?.ordered} onClick={() => chain().toggleOrderedList().run()}>1. List</Button>
        <Button label="Quote" active={state?.quote} onClick={() => chain().toggleBlockquote().run()}>Quote</Button>
        <Button label="Link" active={state?.link} onClick={setLink}>Link</Button>
        <Button label="Divider line" onClick={() => chain().setHorizontalRule().run()}>Line</Button>
        <span className="admin-rte-divider" aria-hidden="true" />
        <Button label="Clear formatting" onClick={() => chain().unsetAllMarks().clearNodes().run()}>Clear</Button>
        <Button label="Undo" onClick={() => chain().undo().run()}>Undo</Button>
        <Button label="Redo" onClick={() => chain().redo().run()}>Redo</Button>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
