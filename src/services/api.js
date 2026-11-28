// Small fetch wrapper for the Nivesh API. Every request sends the session cookie.
// Failures throw an ApiError whose message is safe to show to the user.

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = "GET", body } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Can't reach the server. Check that it's running and try again.", 0);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.error ?? `Request failed (${response.status}).`, response.status);
  return data;
}

/** Runs an API call and turns failure into { ok: false, error }, the shape the forms expect. */
export const attempt = async (call) => {
  try {
    return { ok: true, ...(await call()) };
  } catch (error) {
    return { ok: false, error: error.message };
  }
};
