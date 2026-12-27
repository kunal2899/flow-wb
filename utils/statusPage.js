const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const formatUptime = (seconds) => {
  const s = Math.floor(seconds);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return [d && `${d}d`, h && `${h}h`, m && `${m}m`, `${rem}s`]
    .filter(Boolean)
    .join(" ");
};

/**
 * Renders the server-side HTML status page for GET /status.
 */
const renderStatusPage = ({
  healthy = true,
  uptime = 0,
  version = "1.0.0",
  env = "development",
  checkedAt = new Date().toISOString(),
  services = [],
} = {}) => {
  const safeVersion = escapeHtml(version);
  const safeEnv = escapeHtml(env);
  const safeCheckedAt = escapeHtml(checkedAt);
  const safeUptime = escapeHtml(formatUptime(uptime));

  const serviceRows = services
    .map((svc) => {
      const ok = svc.status === "ok";
      const badgeClass = ok ? "pill-ok" : "pill-down";
      const label = ok ? "Operational" : "Down";
      const detail = svc.latencyMs != null ? `${svc.latencyMs} ms` : svc.detail || "";
      return `
        <div class="row">
          <div>
            <div class="svc-name">${escapeHtml(svc.name)}</div>
            <div class="svc-meta">${escapeHtml(detail)}</div>
          </div>
          <span class="pill ${badgeClass}"><span class="dot"></span> ${label}</span>
        </div>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>System Status &middot; Flow Workflow Builder</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32' fill='none'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='32' y2='32' gradientUnits='userSpaceOnUse'%3E%3Cstop offset='0%25' stop-color='%236366f1'/%3E%3Cstop offset='100%25' stop-color='%237c3aed'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='32' height='32' rx='8' fill='url(%23g)'/%3E%3Cg transform='translate(6,6) scale(0.8333)' stroke='%23ffffff' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect width='8' height='8' x='3' y='3' rx='2'/%3E%3Cpath d='M7 11v4a2 2 0 0 0 2 2h4'/%3E%3Crect width='8' height='8' x='13' y='13' rx='2'/%3E%3C/g%3E%3C/svg%3E" />
  <style>
    :root {
      color-scheme: dark;
      --bg: #020617;
      --surface: #0f172a;
      --border: rgba(148, 163, 184, 0.16);
      --text: #f8fafc;
      --muted: #94a3b8;
      --ok: #10b981;
      --down: #ef4444;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background:
        radial-gradient(circle at 20% 10%, rgba(99, 102, 241, 0.14), transparent 40%),
        var(--bg);
      color: var(--text);
      min-height: 100vh;
      padding: 2rem 1.25rem;
      line-height: 1.5;
    }
    .container { max-width: 720px; margin: 0 auto; }
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 2rem;
      gap: 1rem;
      flex-wrap: wrap;
    }
    .brand { display: flex; align-items: center; gap: 0.7rem; font-weight: 700; }
    .nav { display: flex; gap: 1rem; font-size: 0.85rem; }
    .nav a { color: #a5b4fc; text-decoration: none; }
    .nav a:hover { text-decoration: underline; }
    .banner {
      background: ${healthy ? "rgba(16, 185, 129, 0.1)" : "rgba(239, 68, 68, 0.1)"};
      border: 1px solid ${healthy ? "rgba(16, 185, 129, 0.3)" : "rgba(239, 68, 68, 0.3)"};
      border-radius: 14px;
      padding: 1.25rem 1.5rem;
      margin-bottom: 1.25rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
    }
    .banner h1 { font-size: 1.15rem; color: ${healthy ? "#6ee7b7" : "#fca5a5"}; }
    .banner span { font-size: 0.8rem; color: var(--muted); }
    .card {
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid var(--border);
      border-radius: 14px;
      overflow: hidden;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 1rem 1.25rem;
      border-bottom: 1px solid var(--border);
    }
    .row:last-child { border-bottom: none; }
    .svc-name { font-weight: 600; font-size: 0.95rem; }
    .svc-meta { font-size: 0.8rem; color: var(--muted); }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.78rem;
      font-weight: 600;
      padding: 0.28rem 0.68rem;
      border-radius: 999px;
    }
    .pill-ok {
      color: #6ee7b7;
      background: rgba(16, 185, 129, 0.12);
      border: 1px solid rgba(16, 185, 129, 0.3);
    }
    .pill-ok .dot { background: var(--ok); }
    .pill-down {
      color: #fca5a5;
      background: rgba(239, 68, 68, 0.12);
      border: 1px solid rgba(239, 68, 68, 0.3);
    }
    .pill-down .dot { background: var(--down); }
    .dot { width: 7px; height: 7px; border-radius: 50%; }
    .meta-footer {
      margin-top: 1rem;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.5rem;
      font-size: 0.78rem;
      color: var(--muted);
    }
  </style>
</head>
<body>
  <main class="container">
    <header class="topbar">
      <div class="brand">
        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="flow-brand-grad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#6366f1" />
              <stop offset="100%" stop-color="#7c3aed" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" rx="8" fill="url(#flow-brand-grad)" />
          <g transform="translate(6, 6) scale(0.8333)" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <rect width="8" height="8" x="3" y="3" rx="2" />
            <path d="M7 11v4a2 2 0 0 0 2 2h4" />
            <rect width="8" height="8" x="13" y="13" rx="2" />
          </g>
        </svg>
        <span>Flow System Status</span>
      </div>
      <nav class="nav">
        <a href="/">Home</a>
        <a href="/api-docs">API Docs</a>
      </nav>
    </header>

    <section class="banner">
      <h1>${healthy ? "All Systems Operational" : "Service Degradation Detected"}</h1>
      <span>Uptime: ${safeUptime}</span>
    </section>

    <section class="card">
      ${serviceRows}
    </section>

    <footer class="meta-footer">
      <span>Version v${safeVersion} &middot; env: ${safeEnv}</span>
      <span>Checked at ${safeCheckedAt}</span>
    </footer>
  </main>
</body>
</html>`;
};

module.exports = { renderStatusPage };
