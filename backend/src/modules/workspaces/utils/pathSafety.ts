// Added by AI: Path normalization, safety checks, ignore rules, binary detection, and Monaco language inference

const IGNORED_SEGMENTS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  ".nuxt",
  ".svelte-kit",
  "coverage",
  "__pycache__",
  ".venv",
  "venv",
  "__MACOSX",
]);

const IGNORED_FILENAMES = new Set([
  ".DS_Store",
  "Thumbs.db",
]);

// Added by AI: Secret env files (allowed in workspace editor, excluded from GitHub push/import)
const SECRET_ENV_FILENAMES = new Set([
  ".env",
  ".env.local",
  ".env.development",
  ".env.production",
]);

const BINARY_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".bmp", ".svgz",
  ".pdf", ".zip", ".tar", ".gz", ".7z", ".rar",
  ".woff", ".woff2", ".ttf", ".eot", ".otf",
  ".mp3", ".mp4", ".wav", ".mov", ".avi", ".webm",
  ".exe", ".dll", ".so", ".dylib", ".bin", ".wasm",
  ".sqlite", ".db",
]);

const EXTENSION_LANGUAGE_MAP: Record<string, string> = {
  ".ts": "typescript",
  ".mts": "typescript",
  ".cts": "typescript",
  ".tsx": "tsx",
  ".js": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".jsx": "jsx",
  ".json": "json",
  ".html": "html",
  ".htm": "html",
  ".css": "css",
  ".scss": "scss",
  ".less": "less",
  ".md": "markdown",
  ".yml": "yaml",
  ".yaml": "yaml",
  ".xml": "xml",
  ".svg": "xml",
  ".py": "python",
  ".sh": "shell",
  ".bash": "shell",
  ".sql": "sql",
  ".graphql": "graphql",
  ".dockerfile": "dockerfile",
  ".env": "plaintext",
  ".txt": "plaintext",
};

/**
 * Normalizes a file path to safe POSIX relative format (e.g. "src/App.tsx").
 * Returns null if the path is empty, attempts directory traversal, or contains null bytes.
 */
export function normalizeWorkspacePath(rawPath: string): string | null {
  if (!rawPath || rawPath.includes("\0")) return null;

  let cleaned = rawPath.replace(/\\/g, "/").trim();
  // Strip leading "./" or "/"
  while (cleaned.startsWith("./")) cleaned = cleaned.slice(2);
  while (cleaned.startsWith("/")) cleaned = cleaned.slice(1);
  // Collapse duplicate slashes
  cleaned = cleaned.replace(/\/+/g, "/");
  // Reject directory entries or empty paths
  if (!cleaned || cleaned.endsWith("/")) return null;

  const segments = cleaned.split("/");
  for (const segment of segments) {
    if (!segment || segment === "." || segment === "..") {
      return null;
    }
  }

  return segments.join("/");
}

/** Returns true if the file is a secret .env file (not .env.example). */
export function isEnvSecretFile(normalizedPath: string): boolean {
  const fileName = normalizedPath.split("/").pop() ?? normalizedPath;
  return SECRET_ENV_FILENAMES.has(fileName);
}

/** Returns true if the path belongs to an ignored folder or sensitive/OS file. */
export function shouldIgnorePath(
  normalizedPath: string,
  options: { allowEnv?: boolean } = {},
): boolean {
  const segments = normalizedPath.split("/");
  for (const segment of segments) {
    if (IGNORED_SEGMENTS.has(segment)) return true;
  }
  const fileName = segments[segments.length - 1];
  if (IGNORED_FILENAMES.has(fileName)) return true;
  if (!options.allowEnv && SECRET_ENV_FILENAMES.has(fileName)) return true;
  return false;
}

/** Returns true if the file extension or raw bytes indicate a binary file. */
export function isBinaryContent(normalizedPath: string, bytes: Uint8Array): boolean {
  const lower = normalizedPath.toLowerCase();
  const dotIdx = lower.lastIndexOf(".");
  if (dotIdx !== -1 && BINARY_EXTENSIONS.has(lower.slice(dotIdx))) {
    return true;
  }
  // Check first 8 KB for null bytes (standard heuristic used by git)
  const checkLen = Math.min(bytes.length, 8192);
  for (let i = 0; i < checkLen; i++) {
    if (bytes[i] === 0) return true;
  }
  return false;
}

/** Infers a Monaco-compatible language identifier from a file path. */
export function inferLanguage(normalizedPath: string): string {
  const lower = normalizedPath.toLowerCase();
  const fileName = lower.split("/").pop() ?? lower;
  if (fileName === "dockerfile") return "dockerfile";
  const dotIdx = fileName.lastIndexOf(".");
  if (dotIdx === -1) return "plaintext";
  return EXTENSION_LANGUAGE_MAP[fileName.slice(dotIdx)] ?? "plaintext";
}
