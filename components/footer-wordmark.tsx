"use client";

import { useEffect, useRef, type CSSProperties } from "react";

/**
 * Oversized footer wordmark where each letter reacts to the cursor: letters
 * near the pointer grow heavier and lift, and the accent fills only the part
 * of each glyph under the pointer. Nothing happens until the pointer is over
 * the text itself. At rest a soft accent glow sits in the lower half of the
 * letters and a light sweep passes through them one by one.
 */
export function FooterWordmark({ text = "Drawtiq" }: { text?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const letters = Array.from(root.querySelectorAll<HTMLSpanElement>(".fm-letter"));
    let frame = 0;

    const reset = () => {
      cancelAnimationFrame(frame);
      root.classList.remove("is-active");
      for (const letter of letters) {
        letter.style.removeProperty("--w");
        letter.style.removeProperty("--lift");
        letter.style.removeProperty("--fill");
      }
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        root.classList.add("is-active");
        for (const letter of letters) {
          const box = letter.getBoundingClientRect();
          const x = event.clientX - box.left;
          const y = event.clientY - box.top;
          const distance = Math.abs(event.clientX - (box.left + box.width / 2));
          const reach = Math.max(box.width * 2.2, 1);
          const pull = Math.max(0, 1 - distance / reach);
          letter.style.setProperty("--mx", `${x}px`);
          letter.style.setProperty("--my", `${y}px`);
          letter.style.setProperty("--w", String(Math.round(300 + pull * 500)));
          letter.style.setProperty("--lift", `${(-pull * 6).toFixed(2)}%`);
          letter.style.setProperty("--fill", pull.toFixed(3));
        }
      });
    };

    const target = root.querySelector<HTMLElement>(".fm-wordmark-text");
    target?.addEventListener("pointermove", onMove);
    target?.addEventListener("pointerleave", reset);
    return () => {
      cancelAnimationFrame(frame);
      target?.removeEventListener("pointermove", onMove);
      target?.removeEventListener("pointerleave", reset);
    };
  }, []);

  return (
    <div className="fm-wordmark" ref={ref} aria-hidden="true">
      <span className="fm-wordmark-text">
        {Array.from(text).map((char, index) => (
          <span className="fm-letter" key={`${char}-${index}`} style={{ "--i": index } as CSSProperties}>
            {char}
          </span>
        ))}
      </span>
    </div>
  );
}
