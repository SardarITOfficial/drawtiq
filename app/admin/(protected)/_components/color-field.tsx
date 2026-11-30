"use client";

import { useState } from "react";

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * Colour input for admin forms: a picker plus the hex value. Empty means
 * "use the built-in colour", which a bare picker cannot express.
 */
export function ColorField({
  id,
  name,
  defaultValue,
  placeholder,
}: {
  id: string;
  name: string;
  defaultValue: string;
  placeholder?: string;
}) {
  const [value, setValue] = useState(defaultValue);

  return (
    <div className="admin-image-row">
      <input
        type="color"
        aria-label="Pick a colour"
        value={HEX.test(value) ? value : "#ffffff"}
        onChange={(event) => setValue(event.target.value)}
        className="admin-color-swatch"
      />
      <input
        id={id}
        className="admin-input admin-mono-input"
        name={name}
        value={value}
        onChange={(event) => setValue(event.target.value.trim())}
        placeholder={placeholder ?? "#f3f2ec"}
        pattern="#[0-9a-fA-F]{6}"
        title="A hex colour such as #f3f2ec"
      />
      {value ? (
        <button type="button" className="admin-inline-button" onClick={() => setValue("")}>
          Reset
        </button>
      ) : null}
    </div>
  );
}
