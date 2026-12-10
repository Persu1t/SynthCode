// Added by AI: Lightweight GitHub REST API client using native fetch (no extra dependencies)
import { HttpError } from "routing-controllers";

const GITHUB_API_BASE = "https://api.github.com";

export async function githubFetch<T>(
  token: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  headers.set("Accept", "application/vnd.github+json");
  headers.set("X-GitHub-Api-Version", "2022-11-28");
  headers.set("User-Agent", "SynthCode-IDE");
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${GITHUB_API_BASE}${path}`, { ...init, headers });

  if (!res.ok) {
    let message = `GitHub API error (${res.status})`;
    try {
      const body = (await res.json()) as { message?: string };
      if (body?.message) message = body.message;
    } catch {
      // ignore non-JSON body
    }
    throw new HttpError(res.status, message);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
