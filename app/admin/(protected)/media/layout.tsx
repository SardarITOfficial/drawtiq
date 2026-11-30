import type { ReactNode } from "react";
import { requirePagePermission } from "@/lib/auth";

/** Same access as uploading images in any form: Super Admin, Admin and Editor. */
export default async function MediaLayout({ children }: { children: ReactNode }) {
  await requirePagePermission("content:write");
  return children;
}
