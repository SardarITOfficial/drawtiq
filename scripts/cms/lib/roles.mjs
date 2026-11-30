// Reads the role → permission table from lib/auth/roles.ts without running
// TypeScript, so the snapshot always reflects the source of truth.
import { readFileSync } from "node:fs";

export function ADMIN_ROLES_TABLE() {
  const source = readFileSync("lib/auth/roles.ts", "utf8");
  const block = source.match(/ROLE_PERMISSIONS[^{]*\{([\s\S]*?)\};/)?.[1] ?? "";
  const labels = Object.fromEntries(
    [...(source.match(/ADMIN_ROLE_LABELS[^{]*\{([\s\S]*?)\};/)?.[1] ?? "").matchAll(/(\w+):\s*"([^"]+)"/g)].map((m) => [m[1], m[2]])
  );
  const perms = ["content:write", "settings:write", "inquiries:write", "users:manage"];
  const rows = [...block.matchAll(/(\w+):\s*\[([^\]]*)\]/g)].map((m) => {
    const granted = [...m[2].matchAll(/"([^"]+)"/g)].map((g) => g[1]);
    return `| ${labels[m[1]] ?? m[1]} (\`${m[1]}\`) | ${perms.map((p) => (granted.includes(p) ? "✓" : "–")).join(" | ")} |`;
  });
  return ["| Role | " + perms.join(" | ") + " |", "|---|" + perms.map(() => "---").join("|") + "|", ...rows].join("\n");
}
