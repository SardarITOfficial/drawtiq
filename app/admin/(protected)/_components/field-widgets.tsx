"use client";

import { useState } from "react";
import {
  parseHeading,
  serializeHeading,
  type HeadingLine,
  type HighlightStyle,
} from "@/lib/admin/heading";

/**
 * Structured inputs shared by the section editor and the record forms. None
 * of them shows JSON or markup: headings are lines with a highlighted phrase,
 * lists are rows, and repeatable groups are small sub-forms.
 */

const MAX_HEADING_LINES = 3;

// ---------------------------------------------------------------------------
// Heading
// ---------------------------------------------------------------------------
export function HeadingInput({
  id,
  value,
  onChange,
  allowOutline = false,
}: {
  id: string;
  value: string;
  onChange: (html: string) => void;
  /** The outlined style exists only in the homepage headline. */
  allowOutline?: boolean;
}) {
  const [lines, setLines] = useState<HeadingLine[]>(() => parseHeading(value));

  const update = (next: HeadingLine[]) => {
    setLines(next);
    onChange(serializeHeading(next));
  };
  const setLine = (index: number, patch: Partial<HeadingLine>) =>
    update(lines.map((line, i) => (i === index ? { ...line, ...patch } : line)));

  return (
    <div className="admin-heading-input">
      {lines.map((line, index) => {
        const missing = line.highlight.trim() && !line.text.includes(line.highlight.trim());
        return (
          <fieldset className="admin-heading-line" key={index}>
            <legend>Line {index + 1}</legend>
            <label className="admin-subfield">
              <span>Text</span>
              <input
                id={index === 0 ? id : undefined}
                className="admin-input"
                value={line.text}
                onChange={(event) => setLine(index, { text: event.target.value })}
              />
            </label>
            <label className="admin-subfield">
              <span>Highlighted words (optional)</span>
              <input
                className="admin-input"
                value={line.highlight}
                placeholder="Copy the words to emphasise"
                onChange={(event) => setLine(index, { highlight: event.target.value })}
              />
            </label>
            {allowOutline ? (
              <label className="admin-subfield">
                <span>Highlight style</span>
                <select
                  className="admin-input"
                  value={line.style}
                  onChange={(event) => setLine(index, { style: event.target.value as HighlightStyle })}
                >
                  <option value="italic">Italic</option>
                  <option value="outline">Outlined</option>
                </select>
              </label>
            ) : null}
            {missing ? <p className="admin-field-error">The highlighted words must appear in this line.</p> : null}
            {lines.length > 1 ? (
              <button type="button" className="admin-inline-button" onClick={() => update(lines.filter((_, i) => i !== index))}>
                Remove line
              </button>
            ) : null}
          </fieldset>
        );
      })}
      {lines.length < MAX_HEADING_LINES ? (
        <button
          type="button"
          className="admin-text-button"
          onClick={() => update([...lines, { text: "", highlight: "", style: "italic" }])}
        >
          + Add a line
        </button>
      ) : null}
      <p className="admin-heading-preview" aria-label="Preview">
        <span dangerouslySetInnerHTML={{ __html: serializeHeading(lines) || "&nbsp;" }} />
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// List of short texts
// ---------------------------------------------------------------------------
export function ListInput({
  id,
  value,
  onChange,
  long = false,
  itemLabel = "item",
  max,
}: {
  id: string;
  value: string[];
  onChange: (items: string[]) => void;
  long?: boolean;
  itemLabel?: string;
  max?: number;
}) {
  const items = Array.isArray(value) ? value : [];
  const set = (next: string[]) => onChange(next);
  return (
    <div className="admin-list-input">
      {items.map((item, index) => (
        <div className="admin-list-row" key={index}>
          {long ? (
            <textarea
              id={index === 0 ? id : undefined}
              className="admin-input"
              rows={3}
              value={item}
              aria-label={`${itemLabel} ${index + 1}`}
              onChange={(event) => set(items.map((v, i) => (i === index ? event.target.value : v)))}
            />
          ) : (
            <input
              id={index === 0 ? id : undefined}
              className="admin-input"
              value={item}
              aria-label={`${itemLabel} ${index + 1}`}
              onChange={(event) => set(items.map((v, i) => (i === index ? event.target.value : v)))}
            />
          )}
          <RowControls
            index={index}
            count={items.length}
            label={itemLabel}
            onMove={(from, to) => set(move(items, from, to))}
            onRemove={() => set(items.filter((_, i) => i !== index))}
          />
        </div>
      ))}
      {max === undefined || items.length < max ? (
        <button type="button" className="admin-text-button" onClick={() => set([...items, ""])}>
          + Add {itemLabel}
        </button>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Repeatable groups
// ---------------------------------------------------------------------------
export type ItemField = {
  name: string;
  label: string;
  kind: "text" | "textarea" | "url" | "select" | "heading" | "lines";
  options?: { value: string; label: string }[];
  hint?: string;
};

export function RepeaterInput({
  id,
  value,
  onChange,
  fields,
  itemLabel = "item",
  max,
  fixed = false,
}: {
  id: string;
  value: Array<Record<string, unknown>>;
  onChange: (items: Array<Record<string, unknown>>) => void;
  fields: ItemField[];
  itemLabel?: string;
  max?: number;
  /** A fixed number of items: no adding, removing or reordering. */
  fixed?: boolean;
}) {
  const items = Array.isArray(value) ? value : [];
  const setItem = (index: number, name: string, fieldValue: unknown) =>
    onChange(items.map((item, i) => (i === index ? { ...item, [name]: fieldValue } : item)));
  const blank = () => Object.fromEntries(fields.map((field) => [field.name, ""]));

  return (
    <div className="admin-repeater">
      {items.map((item, index) => (
        <fieldset className="admin-repeater-item" key={index}>
          <legend>
            {itemLabel.charAt(0).toUpperCase() + itemLabel.slice(1)} {index + 1}
          </legend>
          <div className="admin-repeater-fields">
            {fields.map((field) => {
              const fieldId = `${id}-${index}-${field.name}`;
              const raw = item[field.name];
              const text = typeof raw === "string" ? raw : raw == null ? "" : String(raw);
              return (
                <label className={`admin-subfield${field.kind === "textarea" || field.kind === "heading" ? " is-full" : ""}`} key={field.name} htmlFor={fieldId}>
                  <span>{field.label}</span>
                  {field.kind === "textarea" || field.kind === "lines" ? (
                    <textarea
                      id={fieldId}
                      className="admin-input"
                      rows={field.kind === "lines" ? 3 : 4}
                      value={field.kind === "lines" ? text.replace(/<br\s*\/?>/gi, "\n") : text}
                      onChange={(event) =>
                        setItem(index, field.name, field.kind === "lines" ? event.target.value.split(/\r?\n/).join("<br />") : event.target.value)
                      }
                    />
                  ) : field.kind === "select" ? (
                    <select id={fieldId} className="admin-input" value={text} onChange={(event) => setItem(index, field.name, event.target.value)}>
                      {(field.options ?? []).map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  ) : field.kind === "heading" ? (
                    <HeadingInput id={fieldId} value={text} onChange={(html) => setItem(index, field.name, html)} />
                  ) : (
                    <input
                      id={fieldId}
                      className="admin-input"
                      type={field.kind === "url" ? "text" : "text"}
                      inputMode={field.kind === "url" ? "url" : undefined}
                      value={text}
                      onChange={(event) => setItem(index, field.name, event.target.value)}
                    />
                  )}
                  {field.hint ? <small className="admin-field-hint">{field.hint}</small> : null}
                </label>
              );
            })}
          </div>
          {fixed ? null : (
            <RowControls
              index={index}
              count={items.length}
              label={itemLabel}
              onMove={(from, to) => onChange(move(items, from, to))}
              onRemove={() => onChange(items.filter((_, i) => i !== index))}
            />
          )}
        </fieldset>
      ))}
      {!fixed && (max === undefined || items.length < max) ? (
        <button type="button" className="admin-text-button" onClick={() => onChange([...items, blank()])}>
          + Add {itemLabel}
        </button>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Article body blocks
// ---------------------------------------------------------------------------
type Block = { type: "p" | "h2" | "quote" | "list"; text?: string; items?: string[] };
const BLOCK_LABELS: Record<Block["type"], string> = { p: "Paragraph", h2: "Sub-heading", quote: "Quote", list: "Bulleted list" };

export function BlocksInput({ id, value, onChange }: { id: string; value: Block[]; onChange: (blocks: Block[]) => void }) {
  const blocks = Array.isArray(value) ? value : [];
  const set = (index: number, patch: Partial<Block>) => onChange(blocks.map((b, i) => (i === index ? { ...b, ...patch } : b)));
  return (
    <div className="admin-repeater">
      {blocks.map((block, index) => (
        <fieldset className="admin-repeater-item" key={index}>
          <legend>{BLOCK_LABELS[block.type] ?? "Block"} {index + 1}</legend>
          <label className="admin-subfield">
            <span>Type</span>
            <select
              id={index === 0 ? id : undefined}
              className="admin-input"
              value={block.type}
              onChange={(event) => {
                const type = event.target.value as Block["type"];
                set(index, type === "list" ? { type, items: block.items ?? (block.text ? [block.text] : [""]), text: undefined } : { type, text: block.text ?? (block.items ?? []).join(" "), items: undefined });
              }}
            >
              {Object.entries(BLOCK_LABELS).map(([type, label]) => (
                <option key={type} value={type}>{label}</option>
              ))}
            </select>
          </label>
          {block.type === "list" ? (
            <ListInput id={`${id}-${index}-items`} value={block.items ?? []} onChange={(items) => set(index, { items })} itemLabel="point" />
          ) : (
            <label className="admin-subfield is-full">
              <span>Text</span>
              <textarea className="admin-input" rows={block.type === "p" ? 5 : 2} value={block.text ?? ""} onChange={(event) => set(index, { text: event.target.value })} />
            </label>
          )}
          <RowControls
            index={index}
            count={blocks.length}
            label="block"
            onMove={(from, to) => onChange(move(blocks, from, to))}
            onRemove={() => onChange(blocks.filter((_, i) => i !== index))}
          />
        </fieldset>
      ))}
      <div className="admin-row-actions">
        {(Object.keys(BLOCK_LABELS) as Block["type"][]).map((type) => (
          <button
            key={type}
            type="button"
            className="admin-text-button"
            onClick={() => onChange([...blocks, type === "list" ? { type, items: [""] } : { type, text: "" }])}
          >
            + {BLOCK_LABELS[type]}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function move<T>(items: T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function RowControls({
  index,
  count,
  label,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  label: string;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
}) {
  return (
    <div className="admin-row-actions admin-repeater-controls">
      <button type="button" className="admin-inline-button" disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label={`Move ${label} ${index + 1} up`}>↑</button>
      <button type="button" className="admin-inline-button" disabled={index === count - 1} onClick={() => onMove(index, index + 1)} aria-label={`Move ${label} ${index + 1} down`}>↓</button>
      <button type="button" className="admin-inline-button admin-danger-text" onClick={onRemove} aria-label={`Remove ${label} ${index + 1}`}>Remove</button>
    </div>
  );
}

/**
 * Hosts a structured widget inside a plain <form>: keeps the value in state
 * and submits it through a hidden input (JSON for lists and groups, markup
 * for headings), so existing server actions read it like any other field.
 */
export function FormWidget({
  name,
  id,
  kind,
  defaultValue,
  fields,
  itemLabel,
  max,
  allowOutline,
}: {
  name: string;
  id: string;
  kind: "repeater" | "list" | "heading" | "blocks";
  defaultValue: string;
  fields?: ItemField[];
  itemLabel?: string;
  max?: number;
  allowOutline?: boolean;
}) {
  const initial = () => {
    if (kind === "heading") return defaultValue;
    try {
      const parsed = JSON.parse(defaultValue || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };
  const [value, setValue] = useState<unknown>(initial);
  const serialized = kind === "heading" ? String(value ?? "") : JSON.stringify(value ?? []);

  return (
    <>
      <input type="hidden" name={name} value={serialized} />
      {kind === "heading" ? (
        <HeadingInput id={id} value={String(value ?? "")} onChange={setValue} allowOutline={allowOutline} />
      ) : kind === "list" ? (
        <ListInput id={id} value={value as string[]} onChange={setValue} itemLabel={itemLabel} max={max} />
      ) : kind === "blocks" ? (
        <BlocksInput id={id} value={value as Block[]} onChange={setValue} />
      ) : (
        <RepeaterInput id={id} value={value as Array<Record<string, unknown>>} onChange={setValue} fields={fields ?? []} itemLabel={itemLabel} max={max} />
      )}
    </>
  );
}
