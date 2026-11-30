"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SectionField } from "@/lib/admin/section-fields";
import { HeadingInput, ListInput, RepeaterInput } from "../_components/field-widgets";
import { ImageField } from "../_components/image-field";
import { saveSectionAction } from "./section-actions";

type Option = { value: string; label: string };

/**
 * Edits one website section with plain inputs. The stored content stays the
 * single source; only the fields shown here are written back.
 */
export function SectionEditor({
  table,
  id,
  title,
  backHref,
  viewHref,
  fields,
  initialContent,
  seo,
  projectOptions,
  postOptions,
}: {
  table: string;
  id: string;
  title: string;
  backHref: string;
  viewHref?: string;
  fields: SectionField[];
  initialContent: Record<string, unknown>;
  seo?: { title: string; description: string };
  projectOptions: Option[];
  postOptions: Option[];
}) {
  const router = useRouter();
  const [content, setContent] = useState<Record<string, unknown>>(initialContent);
  const [seoValues, setSeoValues] = useState(seo);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    const result = await saveSectionAction({ table, id, content, seo: seoValues });
    setPending(false);
    if (result.ok) {
      setErrors({});
      setMessage({ ok: true, text: "Saved. The live page shows the change on its next load." });
      router.refresh();
    } else {
      setErrors(result.fieldErrors ?? {});
      setMessage({ ok: false, text: result.error ?? "Could not save this section." });
    }
  }

  return (
    <form className="admin-form" onSubmit={handleSubmit}>
      {message ? (
        <div className={`admin-alert ${message.ok ? "admin-alert-success" : "admin-alert-error"}`} role="status">
          {message.text}
        </div>
      ) : null}

      <div className="admin-form-grid">
        {fields.map((field) => (
          <FieldInput
            key={field.key}
            field={field}
            path={field.key}
            value={content[field.key]}
            onChange={(next) => setContent((current) => ({ ...current, [field.key]: next }))}
            errors={errors}
            projectOptions={projectOptions}
            postOptions={postOptions}
          />
        ))}

        {seoValues ? (
          <>
            <div className="admin-form-field is-full">
              <label htmlFor="seo-title">Search title</label>
              <input
                id="seo-title"
                className="admin-input"
                value={seoValues.title}
                maxLength={120}
                onChange={(event) => setSeoValues({ ...seoValues, title: event.target.value })}
              />
              <p className="admin-field-hint">Leave empty to use the page heading. Around 50–60 characters works best.</p>
            </div>
            <div className="admin-form-field is-full">
              <label htmlFor="seo-description">Search description</label>
              <textarea
                id="seo-description"
                className="admin-input"
                rows={3}
                maxLength={320}
                value={seoValues.description}
                onChange={(event) => setSeoValues({ ...seoValues, description: event.target.value })}
              />
              <p className="admin-field-hint">One or two sentences, around 150 characters.</p>
            </div>
          </>
        ) : null}

        {!fields.length && !seoValues ? (
          <p className="admin-field-hint">This section has no editable text.</p>
        ) : null}
      </div>

      <div className="admin-form-actions">
        <button className="admin-button" type="submit" disabled={pending}>
          {pending ? "Saving…" : `Save ${title.toLowerCase()}`}
        </button>
        <Link className="admin-button admin-button-secondary" href={backHref}>
          Back
        </Link>
        {viewHref ? (
          <a className="admin-text-link" href={viewHref} target="_blank" rel="noreferrer">
            View on site {"\u2197\uFE0E"}
          </a>
        ) : null}
      </div>
    </form>
  );
}

function FieldInput({
  field,
  path,
  value,
  onChange,
  errors,
  projectOptions,
  postOptions,
}: {
  field: SectionField;
  path: string;
  value: unknown;
  onChange: (value: unknown) => void;
  errors: Record<string, string>;
  projectOptions: Option[];
  postOptions: Option[];
}) {
  const id = `section-${path.replace(/[^a-z0-9]+/gi, "-")}`;
  const text = typeof value === "string" ? value : value == null ? "" : String(value);
  const error = errors[path];
  const full = !["text", "url", "email", "number", "boolean"].includes(field.kind);
  const wrap = (input: React.ReactNode, labelFor = true) => (
    <div className={`admin-form-field${full ? " is-full" : ""}`}>
      {labelFor ? <label htmlFor={id}>{field.label}</label> : <span className="admin-field-label">{field.label}</span>}
      {input}
      {field.hint ? <p className="admin-field-hint">{field.hint}</p> : null}
      {error ? <p className="admin-field-error">{error}</p> : null}
    </div>
  );

  switch (field.kind) {
    case "heading":
      return wrap(<HeadingInput id={id} value={text} onChange={onChange} allowOutline={field.outline} />, false);
    case "lines":
      return wrap(
        <textarea
          id={id}
          className="admin-input"
          rows={3}
          value={text.replace(/\s*<br\s*\/?>\s*/gi, "\n")}
          onChange={(event) => onChange(event.target.value.split(/\r?\n/).join("<br />"))}
        />
      );
    case "textarea":
      return wrap(<textarea id={id} className="admin-input" rows={4} value={text} onChange={(event) => onChange(event.target.value)} />);
    case "number":
      return wrap(<input id={id} className="admin-input" type="number" value={text} onChange={(event) => onChange(Number(event.target.value))} />);
    case "boolean":
      return (
        <div className="admin-form-field">
          <label className="admin-check">
            <input id={id} type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} />
            <span>{field.label}</span>
          </label>
          {field.hint ? <p className="admin-field-hint">{field.hint}</p> : null}
        </div>
      );
    case "image":
      return wrap(<ImageField id={id} name={`img-${path}`} defaultValue={text} folder="pages" onValueChange={onChange} />);
    case "list":
      return wrap(
        <ListInput id={id} value={Array.isArray(value) ? (value as string[]) : []} onChange={onChange} long={field.long} itemLabel={field.itemLabel} max={field.max} />,
        false
      );
    case "link": {
      const link = value && typeof value === "object" ? (value as { label?: string; href?: string }) : {};
      return wrap(
        <div className="admin-repeater-fields">
          <label className="admin-subfield" htmlFor={id}>
            <span>Label</span>
            <input id={id} className="admin-input" value={link.label ?? ""} onChange={(event) => onChange({ ...link, label: event.target.value })} />
          </label>
          <label className="admin-subfield" htmlFor={`${id}-href`}>
            <span>Link</span>
            <input id={`${id}-href`} className="admin-input" inputMode="url" placeholder="/contact" value={link.href ?? ""} onChange={(event) => onChange({ ...link, href: event.target.value })} />
          </label>
          {errors[`${path}.href`] ? <p className="admin-field-error">{errors[`${path}.href`]}</p> : null}
        </div>,
        false
      );
    }
    case "group": {
      const group = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
      return (
        <fieldset className="admin-fieldset admin-form-field is-full">
          <legend>{field.label}</legend>
          {field.fields.map((sub) => (
            <FieldInput
              key={sub.key}
              field={sub}
              path={`${path}.${sub.key}`}
              value={group[sub.key]}
              onChange={(next) => onChange({ ...group, [sub.key]: next })}
              errors={errors}
              projectOptions={projectOptions}
              postOptions={postOptions}
            />
          ))}
        </fieldset>
      );
    }
    case "repeater":
      return wrap(
        <RepeaterInput
          id={id}
          value={Array.isArray(value) ? (value as Array<Record<string, unknown>>) : []}
          onChange={onChange}
          fields={field.fields}
          itemLabel={field.itemLabel}
          max={field.max}
          fixed={field.fixed}
        />,
        false
      );
    case "projects":
    case "posts": {
      const options = field.kind === "projects" ? projectOptions : postOptions;
      const selected = Array.isArray(value) ? (value as string[]) : [];
      const toggle = (slug: string, on: boolean) => {
        const next = on ? [...selected, slug] : selected.filter((s) => s !== slug);
        // Keep the site's own order (the order of the options).
        onChange(options.map((o) => o.value).filter((s) => next.includes(s)));
      };
      return wrap(
        <div className="admin-picker">
          {options.map((option) => (
            <label className="admin-check" key={option.value}>
              <input
                type="checkbox"
                checked={selected.includes(option.value)}
                disabled={!selected.includes(option.value) && field.max !== undefined && selected.length >= field.max}
                onChange={(event) => toggle(option.value, event.target.checked)}
              />
              <span>{option.label}</span>
            </label>
          ))}
          {!options.length ? <p className="admin-field-hint">No published {field.kind} yet.</p> : null}
        </div>,
        false
      );
    }
    default:
      return wrap(
        <input
          id={id}
          className="admin-input"
          type={field.kind === "email" ? "email" : "text"}
          inputMode={field.kind === "url" ? "url" : undefined}
          value={text}
          onChange={(event) => onChange(event.target.value)}
        />
      );
  }
}
