/**
 * Na Vercel, o pooler Supabase em session (porta 5432) esgota com EMAXCONNSESSION.
 * O runtime usa transaction (6543 + pgbouncer=true); migrate/seed ficam na URL original.
 */
export function urlDoPoolerTransacao(connectionString, { vercel = false } = {}) {
  if (!connectionString || !vercel) return connectionString;
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    return connectionString;
  }
  const host = url.hostname;
  const portaSession = !url.port || url.port === "5432";
  const poolerSupabase = host.includes("pooler.supabase.com");
  if (!poolerSupabase || !portaSession) return connectionString;

  url.port = "6543";
  if (!url.searchParams.has("pgbouncer")) {
    url.searchParams.set("pgbouncer", "true");
  }
  return url.toString();
}
