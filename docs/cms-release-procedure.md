# CMS restructuring · release and rollback procedure

Applies to every phase of the CMS restructuring. Nothing is deployed, and no
SQL is run, without the site owner's separate approval for that release.

## What each release contains

| Item | Location | Notes |
|---|---|---|
| SQL migration | `supabase/migrations/<timestamp>_<name>.sql` | One transaction, safe to re-run, **additive only** unless the release is an approved cleanup |
| Verification queries | `supabase/manual/<timestamp>_<name>.verify.sql` | Read-only; every row should show `ok = true` |
| Rollback SQL | `supabase/manual/<timestamp>_<name>.rollback.sql` | Step 1 is an instant switch; step 2 (commented out) needs approval |
| Code | A reviewed branch, never pushed to `main` before approval | |
| Release notes | `docs/releases/<phase>.md` | What changes for visitors and for editors, and the test results |

## Order of operations (always)

1. **Back up.** Supabase → Database → Backups: confirm a fresh backup exists (or download one). Then run `node scripts/cms/export-public-data.mjs .cms-phase0/pre-<phase>/data`.
2. **Apply SQL** (site owner, Supabase SQL editor): run the migration, then the verify file. Stop if any result differs from the expected values.
3. **Deploy the code**, using the path chosen below.
4. **Verify**: run the post-release checklist below.
5. If anything fails: **roll back** (see below).

SQL always goes first. Each migration is additive, so the code that is currently
live keeps working with the new columns, rows and tables. The new code is only
released once its data exists.

## Deploy path A · GitHub auto-deploy (currently enabled on `main`)

Hostinger rebuilds drawtiq.com on every push to `main` of `nilmanob/drawtiq`.

1. The work stays on a branch (`cms/<phase>`) until approved.
2. After step 2 above succeeds, the approved branch is merged into `main` and pushed. Hostinger builds automatically (about 3–4 minutes).
3. Watch the build in hPanel → Websites → drawtiq.com → Deployments, and wait for "completed".

Never push unreviewed work to `main`: any push goes live.

## Deploy path B · manual ZIP upload

1. Build the package from the approved commit:
   ```bash
   git archive --format=zip -o drawtiq-<commit>.zip <commit> -- app components hooks lib public styles middleware.ts next.config.js next-env.d.ts package.json package-lock.json postcss.config.js tsconfig.json
   ```
2. hPanel → Websites → drawtiq.com → Node.js: upload the ZIP and build with the stored settings (Node 22, Next.js, `npm run build`, output `.next`). Environment variables are kept.
3. If Git auto-deploy is still enabled, a later push to `main` will replace a ZIP deployment. Use one path consistently.

## Post-release checklist

- Build log: `npm install` reports 0 vulnerabilities, and `next build` completed.
- Every public route returns 200 (unknown pages 404; redirects 308), and noindex is still present.
- `node scripts/cms/baseline.mjs .cms-phase0/after-<phase>/baseline --site=http://localhost:3100` (local build of the released commit). Compare with the baseline: only the changes listed in the release notes may differ.
- Admin as each role (Super Admin, Admin, Editor, Viewer): the expected screens open; forbidden saves are refused.
- For every field changed in this release: edit it in the admin, confirm the live page updates, clear it, and confirm the element hides without breaking the layout.

## Rollback

**Code** (fast, no data risk):
- Path A: revert the release commit on `main` and push. Hostinger redeploys the previous code.
- Path B: upload the previous release ZIP. The pre-restructuring package is `.cms-phase0/rollback/drawtiq-e78ed96.zip` (the commit live at Phase 0).

Additive migrations do not need to be reversed for a code rollback: the previous
code ignores the new columns, rows and tables.

**Data** (only if a migration itself wrote wrong values):
1. Run that migration's `.rollback.sql` (site owner, SQL editor).
2. If needed, restore individual values from `.cms-phase0/pre-<phase>/data/*.json`, matching on `id`.
3. Full restore from the Supabase backup is the last resort, because it also reverts any edits made since.

Cleanup migrations (deleting rows or dropping columns) run only after separate
approval. Their rollback is the backup taken immediately before.

## CMS restructuring releases

Verify and rollback scripts live in `supabase/manual/` so the Supabase CLI never
applies them automatically.

| Step | File | Status |
|---|---|---|
| Migration A (content into the database, CMS v2 switch) | `supabase/migrations/20261108000100_cms_v2_content.sql` | Run on 2026-11-08 |
| Verify A | `supabase/manual/20261108000100_cms_v2_content.verify.sql` | Optional re-check |
| Code release (Phases L, 1, 3, 4) | branch `cms/restructure` → `main` | Deploys automatically |
| Migration A2 (cover images, service previews, case-study lead, application form text) | `supabase/migrations/20261108000200_cms_v2_media.sql` | Run on 2026-11-10 |
| Verify A2 | `supabase/manual/20261108000200_cms_v2_media.verify.sql` | Every row ok = true |
| Code release (media library, case-study gallery and button, About team, iPhone symbols) | `main` | Deploys automatically; works before and after Migration B |
| Migration B (case-study button columns, Audit as a menu row, About team copy, studio photo hidden, team duplicates allowed) | `supabase/migrations/20261110000100_cms_v3_gallery_audit.sql` | Run after the code is live |
| Verify B | `supabase/manual/20261110000100_cms_v3_gallery_audit.verify.sql` | Every row ok = true |
| Migration C (search titles and descriptions, unfinished homepage note removed) | `supabase/migrations/20261118000100_seo_launch_content.sql` | Run before the release that opens indexing |
| Verify C | `supabase/manual/20261118000100_seo_launch_content.verify.sql` | Every row ok = true |
| Phase 5 cleanup | `supabase/manual/cms_phase5_cleanup.sql` | Only after separate approval (ends with ROLLBACK) |

Rollback switches, from fastest to slowest:

1. Back to level 2 (Audit added by code again, button fields hidden): the B rollback file.
2. Back to level 1 (built-in images, previews, leads and form text): step 1 of the A2 rollback file.
3. Back to the previous rendering entirely (marker hidden): step 1 of the A rollback file.
4. Previous code: revert the merge commit on `main` and push, or upload `.cms-phase0/rollback/drawtiq-e78ed96.zip`.
