let csrfToken;
let csrfRequest;
async function csrf() {
  if (csrfToken) return csrfToken;
  if (!csrfRequest)
    csrfRequest = fetch("/api/auth/csrf", { credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok)
          throw new Error(
            "Unable to establish a secure session. Please try again.",
          );
        const data = await response.json();
        if (!data.csrf_token)
          throw new Error("The secure session response was incomplete.");
        csrfToken = data.csrf_token;
        return csrfToken;
      })
      .finally(() => {
        csrfRequest = undefined;
      });
  return csrfRequest;
}
/** Same-origin JSON API, including session cookies and CSRF for every mutation. */
export async function api(path, options = {}, retried = false) {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers);
  let body = options.body;
  if (!["GET", "HEAD", "OPTIONS"].includes(method))
    headers.set("X-CSRF-Token", await csrf());
  if (
    body !== undefined &&
    !(body instanceof FormData) &&
    typeof body !== "string"
  ) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(body);
  }
  const response = await fetch(path, {
    ...options,
    method,
    headers,
    body,
    credentials: "same-origin",
  });
  const data =
    response.status === 204 ? null : await response.json().catch(() => null);
  if (data?.csrf_token) csrfToken = data.csrf_token;
  if (!response.ok) {
    if (response.status === 403 && data?.code === "csrf_failed") {
      csrfToken = undefined;
      if (!retried) return api(path, options, true);
    }
    const error = new Error(
      data?.error ||
        data?.message ||
        `Request failed (${response.status}). Please try again.`,
    );
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}
