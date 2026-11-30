"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * The 404 hero: tracks the pointer (as --mx / --my, in %) so the oversized
 * "404" lights up under it, and eases back to centre when the pointer leaves.
 * Nothing moves for visitors who prefer reduced motion.
 */
export function NotFoundStage({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = stage.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let target = { x: 50, y: 40 };
    const current = { x: 50, y: 40 };
    // Light inside the outlined digits: pointer position within the digits
    // block (--dx/--dy); each digit knows its own offset (--ox/--oy).
    const block = element.querySelector<HTMLElement>(".nf-digits");
    const digits = Array.from(element.querySelectorAll<HTMLElement>(".nf-digit"));
    const centre = () => ({ x: (block?.offsetWidth ?? 0) / 2, y: (block?.offsetHeight ?? 0) / 2 });
    const setOffsets = () => {
      for (const digit of digits) {
        digit.style.setProperty("--ox", `${digit.offsetLeft}px`);
        digit.style.setProperty("--oy", `${digit.offsetTop}px`);
      }
    };
    setOffsets();
    let view = centre();
    const viewNow = { ...view };

    const tick = () => {
      current.x += (target.x - current.x) * 0.12;
      current.y += (target.y - current.y) * 0.12;
      element.style.setProperty("--mx", `${current.x.toFixed(2)}%`);
      element.style.setProperty("--my", `${current.y.toFixed(2)}%`);
      element.style.setProperty("--tilt-x", `${((current.x - 50) / 50).toFixed(3)}`);
      element.style.setProperty("--tilt-y", `${((current.y - 50) / 50).toFixed(3)}`);
      viewNow.x += (view.x - viewNow.x) * 0.12;
      viewNow.y += (view.y - viewNow.y) * 0.12;
      block?.style.setProperty("--dx", `${viewNow.x.toFixed(1)}px`);
      block?.style.setProperty("--dy", `${viewNow.y.toFixed(1)}px`);
      const moving = Math.abs(target.x - current.x) + Math.abs(target.y - current.y) + Math.abs(view.x - viewNow.x) / 10 + Math.abs(view.y - viewNow.y) / 10;
      frame = moving > 0.05 ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const onMove = (event: PointerEvent) => {
      const rect = element.getBoundingClientRect();
      target = { x: ((event.clientX - rect.left) / rect.width) * 100, y: ((event.clientY - rect.top) / rect.height) * 100 };
      const box = block?.getBoundingClientRect();
      if (box) view = { x: event.clientX - box.left, y: event.clientY - box.top };
      kick();
    };
    const onLeave = () => {
      target = { x: 50, y: 40 };
      view = centre();
      kick();
    };

    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", setOffsets);
    return () => {
      window.removeEventListener("resize", setOffsets);
      cancelAnimationFrame(frame);
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <section ref={stage} className="nf-stage section-wrap">
      {children}
    </section>
  );
}

/** The address that was requested, as a terminal-style status line. */
export function NotFoundPath() {
  const pathname = usePathname() || "/";
  const shown = pathname.length > 48 ? `${pathname.slice(0, 45)}…` : pathname;
  return (
    <p className="nf-path mono" aria-label={`Requested address ${pathname} was not found`}>
      <span className="nf-path-method">GET</span>
      <span className="nf-path-url">{shown}</span>
      <span className="nf-path-status">404</span>
      <span className="nf-caret" aria-hidden="true" />
    </p>
  );
}
