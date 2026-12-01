# Finalized Backend Implementation Plan: Workspaces, Templates & Gemini AI Completions

## Locked-In Decisions
- **Single TypeScript Backend**: All logic lives inside `backend/` (Python `ai/` service removed).
- **AI Provider**: **Google Gemini** (`@google/genai`, default `gemini-2.5-flash`) behind a clean `IAiProvider` interface (plus `MockAiProvider` for offline unit tests).
- **Local Project Upload**: **`.zip` upload** first using `multer` (memory storage) + `fflate` (pure-TS unzip) for fast, nested-folder uploads.
- **File Storage**: **MongoDB** (`workspaces` + `workspace_files` collections) with strict path safety and size/count limits.

---

## Architecture Overview

```mermaid
flowchart LR
  Frontend["Frontend (React + Monaco)"] -->|"/api/auth/*"| Auth["modules/auth"]
  Frontend -->|"/api/templates/*"| Templates["modules/templates"]
  Frontend -->|"/api/workspaces/*"| Workspaces["modules/workspaces"]
  Frontend -->|"/api/ai/completions*"| AI["modules/ai"]

  Workspaces --> Templates
  Workspaces --> Mongo[("MongoDB\nusers · workspaces · workspace_files")]
  AI -->|"Fetch workspace stack &\nrelated file context"| Workspaces
  AI -->|"GeminiProvider\n(@google/genai)"| Gemini["Google Gemini API\n(gemini-2.5-flash)"]
```

---

## 1. Pre-Flight & Packages

1. **Fix the 1 existing `tsc --noEmit` error on `main`**:
   - In [model.ts](file:///c:/Users/shukl/OneDrive/Desktop/SynthCode/backend/src/shared/interfaces/model.ts#L18-L19), make `otpHash?: string | null` and `otpExpiry?: Date | null` optional so [User.ts](file:///c:/Users/shukl/OneDrive/Desktop/SynthCode/backend/src/modules/auth/classes/transformers/User.ts#L9) implements `IUser` cleanly.
2. **Install backend packages**:
   ```bash
   cd backend
   npm install multer fflate @google/genai
   npm install -D @types/multer @types/jsonwebtoken
   ```
3. **Add config in [config/app.ts](file:///c:/Users/shukl/OneDrive/Desktop/SynthCode/backend/src/config/app.ts) & [backend/.env.example](file:///c:/Users/shukl/OneDrive/Desktop/SynthCode/backend/.env.example)**:
   ```ts
   export const aiConfig = {
     provider: (process.env.AI_PROVIDER ?? 'gemini') as 'gemini' | 'mock',
     apiKey: process.env.GEMINI_API_KEY ?? '',
     model: process.env.AI_MODEL ?? 'gemini-2.5-flash',
     maxCompletionTokens: Number(process.env.AI_MAX_COMPLETION_TOKENS ?? 128),
     timeoutMs: Number(process.env.AI_TIMEOUT_MS ?? 8000),
   };

   export const uploadConfig = {
     maxZipSizeBytes: 10 * 1024 * 1024,      // 10 MB compressed zip
     maxFileSizeBytes: 512 * 1024,           // 512 KB per source file
     maxFilesPerWorkspace: 200,
     maxWorkspaceSizeBytes: 15 * 1024 * 1024, // 15 MB uncompressed text
   };
   ```

---

## 2. Module 1 — Categorized Templates (`backend/src/modules/templates/`)

Follows the auto-loaded module contract (`templatesModuleControllers`, `templatesModuleValidators`, `templatesContainerModules`).

- **Categories & Templates**:
  | Category | Template ID | Starter Files |
  | :--- | :--- | :--- |
  | `frontend` | `react-vite-ts` | `package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `src/main.tsx`, `src/App.tsx`, `src/App.css` |
  | `frontend` | `angular-ts` | `package.json`, `angular.json`, `tsconfig.json`, `src/main.ts`, `src/app/app.component.ts`, `src/app/app.component.html` |
  | `backend` | `node-express-mongo` | `package.json`, `tsconfig.json`, `.env.example`, `src/index.ts`, `src/db.ts`, `src/routes/health.ts` |
  | `fullstack` | `mern-ts` | `README.md`, `client/` (React + Vite), `server/` (Express + MongoDB) |
  | `fullstack` | `nextjs-ts` | `package.json`, `next.config.ts`, `tsconfig.json`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/api/health/route.ts` |
- **Endpoints**:
  - `GET /api/templates` (optional `?category=frontend|backend|fullstack`) — returns `TemplateSummary[]`
  - `GET /api/templates/:templateId` — returns metadata + file paths preview

---

## 3. Module 2 — Workspaces & ZIP Upload (`backend/src/modules/workspaces/`)

### MongoDB Collections
1. **`workspaces`**: `{ _id, ownerId, name, description?, source: 'blank' | 'template' | 'upload', templateId?, category?, fileCount, totalBytes, createdAt, updatedAt }`
   - Index: `{ ownerId: 1, updatedAt: -1 }`
2. **`workspace_files`**: `{ _id, workspaceId, ownerId, path, language, content, sizeBytes, updatedAt }`
   - Unique index: `{ workspaceId: 1, path: 1 }`

### ZIP Upload Pipeline (`POST /api/workspaces/:id/upload-zip`)
1. `multer({ storage: multer.memoryStorage(), limits: { fileSize: uploadConfig.maxZipSizeBytes } }).single('file')`
2. Extract with `fflate.unzipSync(buffer)` (strip single shared root folder if the ZIP wraps everything in `my-project/...`).
3. For each entry, run **`pathSafety.ts`**:
   - Normalize `\` → `/`, strip leading `./` or `/`, reject `..` traversal or null bytes.
   - Skip ignored folders/files: `node_modules/`, `.git/`, `dist/`, `build/`, `.next/`, `.DS_Store`, `.env`.
   - Skip binary files (check for `\0` byte in first 8 KB) and files > `512 KB`.
   - Enforce `maxFilesPerWorkspace` (200) and `maxWorkspaceSizeBytes` (15 MB) to prevent zip bombs.
   - Infer Monaco `language` from extension (`.ts`, `.tsx`, `.js`, `.jsx`, `.json`, `.html`, `.css`, `.md`, etc.).
4. Bulk upsert files into `workspace_files`, update `fileCount` & `totalBytes` on `workspaces`, and return `{ uploadedCount, skipped: [{ path, reason }], totalFiles }`.

### Endpoints (all protected by `@UseBefore(AuthMiddleware)`)
- `GET /api/workspaces` — list user's workspaces
- `POST /api/workspaces` — create blank or from `templateId`
- `GET /api/workspaces/:id` — workspace metadata + file tree (paths & sizes, no heavy content)
- `DELETE /api/workspaces/:id` — delete workspace + cascade delete `workspace_files`
- `POST /api/workspaces/:id/upload-zip` — upload `.zip` project archive
- `GET /api/workspaces/:id/files?path=src/App.tsx` — read single file
- `PUT /api/workspaces/:id/files` — create or update file `{ path, content }`
- `PATCH /api/workspaces/:id/files/rename` — rename/move `{ oldPath, newPath }`
- `DELETE /api/workspaces/:id/files?path=src/App.tsx` — delete file

---

## 4. Module 3 — Gemini AI Completions (`backend/src/modules/ai/`)

### Context-Aware FIM Pipeline
1. **Request DTO (`CompletionDto`)**: `{ workspaceId?, filePath, language, prefix, suffix, maxTokens? }`
2. **`ContextBuilder`**:
   - If `workspaceId` is provided, verify ownership and fetch:
     - Workspace `templateId` / `category` + `package.json` (so Gemini knows the exact libraries/versions).
     - Up to 2–3 sibling files referenced by relative `import ... from './...'` in `prefix` (trimmed to a tight character budget, e.g., ~4,000 chars total).
   - Trim `prefix` (last ~200 lines) and `suffix` (next ~60 lines) and build a Fill-in-the-Middle prompt instructing Gemini to return **only raw code to insert at the cursor** (no markdown fences, no prose).
3. **`GeminiProvider`** (`@google/genai`):
   - Uses `ai.models.generateContent(...)` for single-shot and `ai.models.generateContentStream(...)` for SSE streaming with `temperature: 0.2`, `maxOutputTokens: aiConfig.maxCompletionTokens`.
   - Post-processes output to strip accidental ```` ``` ```` fences.
4. **Guards**:
   - Simple per-user in-memory rate limit (e.g., 30 req/min).
   - Tie an `AbortController` to Express `req.on('close')` on the streaming route so cancelled Monaco keystrokes don't waste Gemini quota.

### Endpoints (protected by `@UseBefore(AuthMiddleware)`)
- `POST /api/ai/completions` — returns `{ completion, model, provider, latencyMs }`
- `POST /api/ai/completions/stream` — SSE stream (`data: {"delta":"..."}\n\n` ... `data: [DONE]\n\n`)

---

## 5. Repo Cleanup (Single Backend)
Once you remove the `ai/` folder:
- Remove the `ai` service from [docker-compose.yml](file:///c:/Users/shukl/OneDrive/Desktop/SynthCode/docker-compose.yml).
- Remove the `ai` job from [.github/workflows/ci.yml](file:///c:/Users/shukl/OneDrive/Desktop/SynthCode/.github/workflows/ci.yml).
- Update [docs/architecture.md](file:///c:/Users/shukl/OneDrive/Desktop/SynthCode/docs/architecture.md) to reflect the single TypeScript backend.

---

## 12–15 Day Shipping Roadmap (Resume-Ready)

| Days | Focus | Deliverable |
| :--- | :--- | :--- |
| **Days 1–2** | Backend: `templates` + `WorkspaceRepository` | Fix `IUser` typecheck, build `modules/templates` (5 templates) & MongoDB `workspaces`/`workspace_files` repo |
| **Days 3–4** | Backend: `workspaces` + ZIP upload | CRUD routes, `multer` + `fflate` ZIP upload with `pathSafety.ts`, Swagger docs & unit tests |
| **Days 5–6** | Backend: `modules/ai` (Gemini) | `GeminiProvider`, `ContextBuilder` (FIM + `package.json`/imports), `/completions` + `/completions/stream`, remove Python `ai/` |
| **Days 7–8** | Frontend: Auth UI + Dashboard | Login / Register / OTP pages, JWT token storage + refresh interceptor, Workspace dashboard (create from template or upload `.zip`) |
| **Days 9–11** | Frontend: Monaco Editor + File Explorer | File tree sidebar, multi-tab Monaco Editor, save (`Ctrl+S`), create/rename/delete files |
| **Days 12–13** | Frontend: Inline AI Ghost-Text | Wire Monaco `InlineCompletionsProvider` to `/api/ai/completions` (debounced + abortable) |
| **Days 14–15** | Polish, Docker & Deployment | End-to-end tests, demo GIF/screenshots for `README.md`, deploy frontend + backend + MongoDB Atlas for live resume link |
