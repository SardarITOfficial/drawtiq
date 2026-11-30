// Public Supabase connection values for read-only CMS tooling.
//
// Uses SUPABASE_URL / SUPABASE_ANON_KEY (or the NEXT_PUBLIC_ names) when set.
// Otherwise reads them from the live site's admin login bundle, where they are
// already public. Never put a service-role or secret key here: these scripts
// only ever read what an anonymous visitor can read.

const SITE = process.env.CMS_SITE_URL || "https://drawtiq.com";

export async function publicEnv() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) return check({ url, key });

  const login = await (await fetch(`${SITE}/admin/login`)).text();
  const chunk = login.match(/\/_next\/static\/chunks\/app\/admin\/login\/page-[^"]+\.js/)?.[0];
  if (!chunk) throw new Error("Could not find the admin login bundle on " + SITE);
  const js = await (await fetch(SITE + chunk)).text();
  return check({
    url: js.match(/https:\/\/[a-z0-9]{20}\.supabase\.co/)?.[0],
    key: js.match(/sb_publishable_[A-Za-z0-9_-]+/)?.[0],
  });
}

function check(env) {
  if (!env.url || !env.key) throw new Error("Supabase URL or public key not found.");
  if (/^sb_secret_/.test(env.key)) throw new Error("Refusing to use a secret key.");
  return env;
}

/** GET every row of a table the anon role can read, in pages of 1000. */
export async function readAll({ url, key }, table, query = "select=*") {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${url}/rest/v1/${table}?${query}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Range: `${from}-${from + 999}` },
    });
    if (!res.ok) throw new Error(`${table}: HTTP ${res.status} ${await res.text()}`);
    const page = await res.json();
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}
