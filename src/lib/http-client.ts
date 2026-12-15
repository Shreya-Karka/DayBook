/**
 * The browser's way of calling our API. Turns the server's error JSON into
 * an ApiError with a message that is safe to show to the user.
 */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => null)) as
    | (T & { error?: { code: string; message: string } })
    | null;
  if (!res.ok) {
    throw new ApiError(
      res.status,
      body?.error?.code ?? "error",
      // Empty when the server sent no words (a network or proxy error); the
      // screen then shows its own message in the person's language.
      body?.error?.message ?? "",
    );
  }
  return body as T;
}

/** SWR fetcher. */
export const fetcher = <T>(url: string) => apiFetch<T>(url);

export const jsonBody = (data: unknown) => JSON.stringify(data);
