import type { CSSProperties, ReactNode } from "react";
import type { RichDoc, RichNode } from "@/lib/content/rich-text";

/** Renders a cleaned rich text document as React elements (no raw HTML). */
function renderText(node: RichNode, key: number): ReactNode {
  let out: ReactNode = node.text;
  const style: CSSProperties = {};
  for (const mark of node.marks ?? []) {
    if (mark.type === "bold") out = <strong>{out}</strong>;
    else if (mark.type === "italic") out = <em>{out}</em>;
    else if (mark.type === "underline") out = <u>{out}</u>;
    else if (mark.type === "strike") out = <s>{out}</s>;
    else if (mark.type === "textStyle") {
      if (mark.attrs.fontSize) style.fontSize = mark.attrs.fontSize;
      if (mark.attrs.fontWeight) style.fontWeight = Number(mark.attrs.fontWeight);
    }
  }
  if (style.fontSize || style.fontWeight) out = <span style={style}>{out}</span>;
  const link = node.marks?.find((mark) => mark.type === "link");
  if (link?.type === "link") {
    const external = /^https?:\/\//i.test(link.attrs.href);
    out = (
      <a href={link.attrs.href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {out}
      </a>
    );
  }
  return <span key={key}>{out}</span>;
}

function renderNode(node: RichNode, key: number): ReactNode {
  const children = (node.content ?? []).map((child, index) => renderNode(child, index));
  switch (node.type) {
    case "text": return renderText(node, key);
    case "paragraph": return <p key={key}>{children}</p>;
    case "heading": return node.attrs?.level === 3 ? <h3 key={key}>{children}</h3> : <h2 key={key}>{children}</h2>;
    case "bulletList": return <ul key={key}>{children}</ul>;
    case "orderedList": return <ol key={key} start={Number(node.attrs?.start) || undefined}>{children}</ol>;
    case "listItem": return <li key={key}>{children}</li>;
    case "blockquote": return <blockquote key={key}>{children}</blockquote>;
    case "hardBreak": return <br key={key} />;
    case "horizontalRule": return <hr key={key} />;
    default: return null;
  }
}

export function RichDocument({ doc, className = "" }: { doc: RichDoc; className?: string }) {
  return <div className={`rich-content ${className}`.trim()}>{doc.content.map((node, index) => renderNode(node, index))}</div>;
}
