import type { ReactNode } from "react";
import { requirePagePermission } from "@/lib/auth";

/** Same access as every content editor: Super Admin, Admin and Editor. */
export default async function FaqsLayout({ children }: { children: ReactNode }) {
  await requirePagePermission("content:write");
  return children;
}
