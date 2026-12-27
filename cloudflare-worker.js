export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (
      url.pathname === "/v1" ||
      url.pathname.startsWith("/v1/") ||
      url.pathname === "/api-docs" ||
      url.pathname.startsWith("/api-docs/") ||
      url.pathname === "/status"
    ) {
      const targetUrl = new URL(url.pathname + url.search, env.API_ORIGIN);
      const headers = new Headers(request.headers);
      headers.delete("host");
      headers.set("X-Forwarded-Host", url.host);
      headers.set("X-Forwarded-Proto", url.protocol.replace(":", ""));

      return fetch(
        new Request(targetUrl.toString(), {
          method: request.method,
          headers,
          body:
            request.method === "GET" || request.method === "HEAD"
              ? undefined
              : request.body,
          redirect: "manual",
        })
      );
    }

    return env.ASSETS.fetch(request);
  },
};
