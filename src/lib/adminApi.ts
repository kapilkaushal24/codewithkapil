"use client";

/** Fetch helper for the admin panel. Sends the CSRF header the API requires on every write. */
export class ApiError extends Error {
  constructor(public status: number, public data: { error?: string; errors?: Record<string, string> } | null) {
    super(data?.error ?? (data?.errors ? Object.values(data.errors)[0] : `Request failed (${status})`));
  }
}

export async function adminFetch<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  const res = await fetch(path, {
    ...rest,
    credentials: "same-origin",
    headers: {
      "X-Requested-With": "cwk",
      ...(json !== undefined ? { "content-type": "application/json" } : {}),
      ...headers,
    },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  if (res.status === 401 && !path.startsWith("/api/auth/login")) {
    // A full page load on purpose: it drops every piece of admin state.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`;
    throw new ApiError(401, { error: "Please sign in again." });
  }
  const data = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}

export interface FieldSchema {
  name: string; label: string; required: boolean; isNullable: boolean;
  kind: "Auto" | "TextArea" | "Markdown" | "Image" | "File" | "Color" | "Lookup" | "Password";
  type: "string" | "number" | "bool" | "datetime" | "enum";
  enumValues: string[] | null; lookup: string | null;
  list: boolean; readOnly: boolean; group: string; help: string | null;
}

export interface EntitySchema {
  key: string; title: string; singular: string; icon: string; section: string;
  canCreate: boolean; canDelete: boolean; hint: string | null; fields: FieldSchema[];
}

export interface Me { email: string; mustChangePassword: boolean; /** A local copy of the site that edits the live database. */ liveData?: boolean }
