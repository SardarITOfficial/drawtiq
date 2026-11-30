"use client";

import { useEffect, useRef } from "react";

/**
 * Soft accent glow that follows the pointer across the modern footer. Writes
 * two CSS variables on the footer; the gradient itself lives in CSS. Skipped
 * for touch input and when the visitor prefers reduced motion.
 */
export function FooterSpotlight() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const footer = ref.current?.parentElement;
    if (!footer || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = footer.getBoundingClientRect();
        footer.style.setProperty("--fm-x", `${event.clientX - rect.left}px`);
        footer.style.setProperty("--fm-y", `${event.clientY - rect.top}px`);
        footer.classList.add("is-lit");
      });
    };
    const onLeave = () => footer.classList.remove("is-lit");

    footer.addEventListener("pointermove", onMove);
    footer.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      footer.removeEventListener("pointermove", onMove);
      footer.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <span ref={ref} className="fm-spotlight" aria-hidden="true" />;
}
