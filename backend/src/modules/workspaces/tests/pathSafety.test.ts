// Added by AI: Unit tests for workspace path safety, ignore rules, binary detection, and language inference
import { describe, expect, it } from "vitest";
import {
  inferLanguage,
  isBinaryContent,
  normalizeWorkspacePath,
  shouldIgnorePath,
} from "../utils/pathSafety.js";

describe("pathSafety", () => {
  it("normalizes slashes and strips leading prefixes", () => {
    expect(normalizeWorkspacePath("./src\\App.tsx")).toBe("src/App.tsx");
    expect(normalizeWorkspacePath("/server//src/index.ts")).toBe("server/src/index.ts");
  });

  it("rejects traversal, null bytes, and directory entries", () => {
    expect(normalizeWorkspacePath("../secret.txt")).toBeNull();
    expect(normalizeWorkspacePath("src/../../etc/passwd")).toBeNull();
    expect(normalizeWorkspacePath("src/app.ts\0.txt")).toBeNull();
    expect(normalizeWorkspacePath("src/")).toBeNull();
  });

  it("ignores noisy build/dependency folders and sensitive files", () => {
    expect(shouldIgnorePath("node_modules/react/index.js")).toBe(true);
    expect(shouldIgnorePath(".git/HEAD")).toBe(true);
    expect(shouldIgnorePath("backend/.env")).toBe(true);
    expect(shouldIgnorePath("src/App.tsx")).toBe(false);
  });

  it("detects binary files by extension or null bytes", () => {
    expect(isBinaryContent("logo.png", new Uint8Array([1, 2, 3]))).toBe(true);
    expect(isBinaryContent("data.txt", new Uint8Array([65, 0, 66]))).toBe(true);
    expect(isBinaryContent("index.ts", new TextEncoder().encode("const x = 1;"))).toBe(false);
  });

  it("infers Monaco-compatible languages", () => {
    expect(inferLanguage("src/App.tsx")).toBe("tsx");
    expect(inferLanguage("server/index.ts")).toBe("typescript");
    expect(inferLanguage("Dockerfile")).toBe("dockerfile");
    expect(inferLanguage("README.md")).toBe("markdown");
  });
});
