const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/**
 * Renders the server-side HTML welcome page for GET /.
 */
const renderWelcomePage = ({
  frontendUrl = "http://localhost:5173",
  apiDocsPath = "/api-docs",
  apiPrefix = "/v1",
  version = "1.0.0",
  env = "development",
} = {}) => {
  const safeFrontendUrl = escapeHtml(frontendUrl);
  const safeApiDocsPath = escapeHtml(apiDocsPath);
  const safeApiPrefix = escapeHtml(apiPrefix);
  const safeVersion = escapeHtml(version);
  const safeEnv = escapeHtml(env);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Flow: Workflow Builder API</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32' fill='none'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='32' y2='32' gradientUnits='userSpaceOnUse'%3E%3Cstop offset='0%25' stop-color='%236366f1'/%3E%3Cstop offset='100%25' stop-color='%237c3aed'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='32' height='32' rx='8' fill='url(%23g)'/%3E%3Cg transform='translate(6,6) scale(0.8333)' stroke='%23ffffff' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect width='8' height='8' x='3' y='3' rx='2'/%3E%3Cpath d='M7 11v4a2 2 0 0 0 2 2h4'/%3E%3Crect width='8' height='8' x='13' y='13' rx='2'/%3E%3C/g%3E%3C/svg%3E" />
  <style>
    :root {
      color-scheme: dark;
      --bg: #020617;
      --surface: #0f172a;
      --surface-2: #1e293b;
      --border: rgba(148, 163, 184, 0.16);
      --text: #f8fafc;
      --muted: #94a3b8;
      --accent: #6366f1;
      --accent-2: #8b5cf6;
      --success: #10b981;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background:
        radial-gradient(circle at 15% 10%, rgba(99, 102, 241, 0.16), transparent 40%),
        radial-gradient(circle at 85% 20%, rgba(139, 92, 246, 0.12), transparent 35%),
        var(--bg);
      color: var(--text);
      min-height: 100vh;
      line-height: 1.6;
      padding: 2rem 1.25rem;
    }
    .container {
      max-width: 920px;
      margin: 0 auto;
    }
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 1rem;
      margin-bottom: 2.5rem;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      font-weight: 700;
      font-size: 1.125rem;
      letter-spacing: -0.01em;
    }
    .logo {
      width: 36px;
      height: 36px;
      border-radius: 9px;
      display: grid;
      place-items: center;
      overflow: hidden;
      box-shadow: 0 8px 24px rgba(99, 102, 241, 0.3);
    }
    .logo svg {
      width: 100%;
      height: 100%;
      display: block;
    }
    .badges {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.75rem;
      font-weight: 600;
      padding: 0.3rem 0.7rem;
      border-radius: 999px;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--muted);
    }
    .badge-live {
      color: #6ee7b7;
      border-color: rgba(16, 185, 129, 0.3);
      background: rgba(16, 185, 129, 0.1);
    }
    .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--success);
    }
    .hero {
      background: rgba(15, 23, 42, 0.8);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 2rem;
      margin-bottom: 1.5rem;
      backdrop-filter: blur(8px);
    }
    h1 {
      font-size: clamp(1.75rem, 4vw, 2.35rem);
      line-height: 1.2;
      letter-spacing: -0.02em;
      margin-bottom: 0.75rem;
    }
    .subtitle {
      color: var(--muted);
      font-size: 1rem;
      max-width: 68ch;
      margin-bottom: 1.5rem;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.68rem 1.15rem;
      border-radius: 10px;
      font-size: 0.9rem;
      font-weight: 600;
      text-decoration: none;
      transition: transform 0.12s ease, opacity 0.12s ease, border-color 0.12s ease;
    }
    .btn:hover { transform: translateY(-1px); }
    .btn-primary {
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      color: #ffffff;
      box-shadow: 0 8px 20px rgba(99, 102, 241, 0.25);
    }
    .btn-secondary {
      background: var(--surface-2);
      color: var(--text);
      border: 1px solid var(--border);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 1rem;
      margin-bottom: 1.5rem;
    }
    .card {
      background: rgba(15, 23, 42, 0.7);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 1.25rem;
    }
    .card h2 {
      font-size: 0.95rem;
      margin-bottom: 0.5rem;
      color: #e2e8f0;
    }
    .card p, .card li {
      font-size: 0.875rem;
      color: var(--muted);
    }
    .card ul {
      padding-left: 1.1rem;
      display: grid;
      gap: 0.35rem;
    }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.82rem;
      background: rgba(148, 163, 184, 0.12);
      color: #c7d2fe;
      padding: 0.15rem 0.4rem;
      border-radius: 6px;
    }
    .footer {
      text-align: center;
      color: var(--muted);
      font-size: 0.8rem;
      margin-top: 2rem;
    }
    .footer a { color: #a5b4fc; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <main class="container">
    <header class="topbar">
      <div class="brand">
        <div class="logo">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none" aria-hidden="true">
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
        </div>
        <span>Flow: Workflow Builder</span>
      </div>
      <div class="badges">
        <span class="badge badge-live"><span class="dot"></span> API Online</span>
        <span class="badge">v${safeVersion}</span>
        <span class="badge">env: ${safeEnv}</span>
      </div>
    </header>

    <section class="hero">
      <h1>Build, automate, and orchestrate workflows effortlessly.</h1>
      <p class="subtitle">
        Flow is a backend-first, modular workflow automation platform separating REST API handling
        from distributed background job execution. Design pipelines with Action, Condition, and Delay
        nodes, and trigger them via CRON, one-time schedules, or manual/API calls.
      </p>
      <div class="actions">
        <a class="btn btn-primary" href="${safeApiDocsPath}">Open API Docs</a>
        <a class="btn btn-secondary" href="${safeFrontendUrl}" target="_blank" rel="noreferrer">Open App</a>
      </div>
    </section>

    <section class="grid">
      <article class="card">
        <h2>Core Capabilities</h2>
        <ul>
          <li><strong>Nodes:</strong> Action, Condition (rule-based branching), and Delay</li>
          <li><strong>Triggers:</strong> CRON, Schedule, and Manual execution</li>
          <li><strong>Reliability:</strong> Fault-tolerant runtime state recovery on startup</li>
        </ul>
      </article>

      <article class="card">
        <h2>Architecture Stack</h2>
        <ul>
          <li><strong>API:</strong> Node.js + Express 5 + JWT Auth</li>
          <li><strong>Queue &amp; Workers:</strong> BullMQ + Redis</li>
          <li><strong>Database:</strong> PostgreSQL + Sequelize ORM</li>
        </ul>
      </article>

      <article class="card">
        <h2>API Quick Reference</h2>
        <ul>
          <li>Base URL: <code>${safeApiPrefix}</code></li>
          <li>Swagger UI: <a href="${safeApiDocsPath}" style="color:#a5b4fc;text-decoration:none;"><code>${safeApiDocsPath}</code></a></li>
          <li>Rate Limit: 100 req / 15 min per IP (prod)</li>
        </ul>
      </article>
    </section>

    <footer class="footer">
      Flow Workflow Builder API &middot; <a href="/status">System Status</a> &middot; <a href="${safeApiDocsPath}">API Documentation</a> &middot; <a href="https://github.com/kunal2899/flow-wb" target="_blank" rel="noreferrer">GitHub</a>
    </footer>
  </main>
</body>
</html>`;
};

module.exports = { renderWelcomePage };
