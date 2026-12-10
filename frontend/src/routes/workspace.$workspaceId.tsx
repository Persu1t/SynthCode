// Dark Obsidian (#0C1219) Monaco IDE workspace route with nested FileTree, VS Code Terminal, Fira Code, and JSX support
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Editor, { DiffEditor, type Monaco } from '@monaco-editor/react';
import { ArrowLeft, FilePlus, FolderPlus, GitBranch, Monitor, Play, Save, Terminal as TerminalIcon, X } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { apiDelete, apiGet, apiPatch, apiPut } from '@/services/api';
import { FileTree } from '@/features/ide/FileTree';
import { IdeTerminal } from '@/features/ide/IdeTerminal';
import { GithubDrawer, type WorkspaceGithubMeta } from '@/features/ide/GithubDrawer';
import { registerImportPathProvider } from '@/features/ide/importPathProvider';
import type { WorkspaceFileMeta } from '@/features/ide/buildFileTree';
import { getWebContainer, toFileSystemTree } from '@/features/ide/web-container';

interface WorkspaceDetail {
  id: string;
  name: string;
  category: string | null;
  fileCount: number;
  totalBytes: number;
  github: WorkspaceGithubMeta | null;
  files: WorkspaceFileMeta[];
}

interface WorkspaceFileData {
  id: string;
  filePath: string;
  fileLanguage: string;
  fileContent: string;
  sizeBytes: number;
}

export const Route = createFileRoute('/workspace/$workspaceId')({
  component: IdeWorkspacePage,
});

function toMonacoLanguage(lang: string | undefined): string {
  if (!lang) return 'typescript';
  if (lang === 'tsx') return 'typescript';
  if (lang === 'jsx') return 'javascript';
  return lang;
}

// Removed async from component; boot WebContainer in useEffect, mount full file contents, sync saves, and listen for server-ready preview
import type { WebContainer } from '@webcontainer/api';

function IdeWorkspacePage() {
  const { workspaceId } = Route.useParams();
  const { user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [webcontainer, setWebcontainer] = useState<WebContainer | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [activePath, setActivePath] = useState<string | null>(null);
  // Multi-tab open files state
  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [editorContent, setEditorContent] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(true);
  // Toggle GitHub slide-over drawer + active side-by-side Diff view
  const [githubOpen, setGithubOpen] = useState(false);
  const [diffPath, setDiffPath] = useState<string | null>(null);

  const { data: diffData } = useQuery({
    queryKey: ['github-diff', workspaceId, diffPath],
    queryFn: ({ signal }) =>
      apiGet<{ path: string; status: string; oldContent: string; newContent: string }>(
        `/api/github/workspaces/${workspaceId}/diff?path=${encodeURIComponent(diffPath!)}`,
        signal,
      ),
    enabled: !!user && !!diffPath,
  });
  // Track one-click Run Project state (install + dev server)
  const [runStatus, setRunStatus] = useState<'idle' | 'installing' | 'starting' | 'running'>('idle');
  // VS Code-style inline creation input state in Explorer
  const [creatingMode, setCreatingMode] = useState<'file' | 'folder' | null>(null);
  const [creatingPath, setCreatingPath] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  // Ref to latest handleSave so Monaco Ctrl+S never uses a stale closure
  const saveRef = useRef<() => Promise<void>>(async () => {});
  // Store Monaco instance + editor instance + full workspace files
  const monacoRef = useRef<Monaco | null>(null);
  const editorRef = useRef<{ getValue: () => string } | null>(null);
  const filesMetaRef = useRef<WorkspaceFileMeta[]>([]);
  const importProviderCleanupRef = useRef<(() => void) | null>(null);
  const [workspaceFilesCache, setWorkspaceFilesCache] = useState<WorkspaceFileData[]>([]);

  const { data: workspace, isLoading: wsLoading } = useQuery({
    queryKey: ['workspace', workspaceId],
    queryFn: ({ signal }) => apiGet<WorkspaceDetail>(`/api/workspaces/${workspaceId}`, signal),
    enabled: !!user,
  });

  // Boot WebContainer once and listen for dev server preview URL
  useEffect(() => {
    let cancelled = false;
    getWebContainer()
      .then((wc) => {
        if (cancelled) return;
        setWebcontainer(wc);
        wc.on('server-ready', (_port, url) => {
          setPreviewUrl(url);
        });
      })
      .catch((err) => console.error('WebContainer boot failed:', err));
    return () => {
      cancelled = true;
    };
  }, []);

  // Open a file in multi-tab bar and set it active
  const openFile = useCallback((filePath: string) => {
    setOpenTabs((prev) => (prev.includes(filePath) ? prev : [...prev, filePath]));
    setActivePath(filePath);
  }, []);

  // Close a tab and switch to an adjacent open tab if needed
  const closeTab = useCallback(
    (filePath: string) => {
      setOpenTabs((prev) => {
        const next = prev.filter((p) => p !== filePath);
        if (activePath === filePath) {
          const idx = prev.indexOf(filePath);
          const fallback = next[Math.min(idx, next.length - 1)] ?? null;
          setActivePath(fallback);
          if (!fallback) {
            setEditorContent('');
            setIsDirty(false);
          }
        }
        return next;
      });
    },
    [activePath],
  );

  useEffect(() => {
    if (!activePath && workspace?.files?.length) {
      openFile(workspace.files[0].filePath);
    }
  }, [activePath, openFile, workspace]);

  // Toggle terminal with Ctrl+` and save with Ctrl+S globally
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === '`') {
        e.preventDefault();
        setTerminalOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        // Prevent browser Save dialog and trigger workspace save
        e.preventDefault();
        void saveRef.current();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Helper to register/update a file as a Monaco model using file:/// URI for cross-file imports & autocomplete
  const syncModelToMonaco = useCallback((filePath: string, content: string, lang?: string) => {
    const monaco = monacoRef.current;
    if (!monaco) return;
    const uri = monaco.Uri.parse(`file:///${filePath}`);
    const existing = monaco.editor.getModel(uri);
    if (existing) {
      if (existing.getValue() !== content) {
        existing.setValue(content);
      }
    } else {
      monaco.editor.createModel(content, toMonacoLanguage(lang), uri);
    }
  }, []);

  // Fetch full file contents once per workspace, mount into WebContainer, and sync to Monaco for cross-file IntelliSense
  useEffect(() => {
    if (!workspace?.files?.length) return;
    let cancelled = false;

    Promise.all(
      workspace.files.map((f) =>
        apiGet<WorkspaceFileData>(
          `/api/workspaces/${workspaceId}/files?path=${encodeURIComponent(f.filePath)}`,
        ),
      ),
    )
      .then((fullFiles) => {
        if (cancelled) return;
        setWorkspaceFilesCache(fullFiles);
        for (const f of fullFiles) {
          syncModelToMonaco(f.filePath, f.fileContent, f.fileLanguage);
        }
        if (webcontainer) {
          return webcontainer.mount(toFileSystemTree(fullFiles));
        }
      })
      .catch((err) => console.error('Failed to mount workspace files:', err));

    return () => {
      cancelled = true;
    };
  }, [webcontainer, workspace?.id, workspace?.files?.length, workspaceId, syncModelToMonaco]);

  const { data: activeFile } = useQuery({
    queryKey: ['workspace-file', workspaceId, activePath],
    queryFn: ({ signal }) =>
      apiGet<WorkspaceFileData>(
        `/api/workspaces/${workspaceId}/files?path=${encodeURIComponent(activePath!)}`,
        signal,
      ),
    enabled: !!user && !!activePath,
  });

  useEffect(() => {
    if (activeFile) {
      setEditorContent(activeFile.fileContent);
      setIsDirty(false);
    }
  }, [activeFile]);

  const createFileByPath = useCallback(
    async (filePath: string) => {
      const cleaned = filePath.trim().replace(/^\/+/, '');
      if (!cleaned) return;
      await apiPut(`/api/workspaces/${workspaceId}/files`, {
        path: cleaned,
        content: '',
      });
      // Also create parent folders + file inside running WebContainer safely
      if (webcontainer) {
        try {
          const lastSlash = cleaned.lastIndexOf('/');
          if (lastSlash !== -1) {
            await webcontainer.fs.mkdir(cleaned.slice(0, lastSlash), { recursive: true });
          }
          await webcontainer.fs.writeFile(cleaned, '');
        } catch (wcErr) {
          console.warn('WebContainer createFile skipped:', wcErr);
        }
      }
      // Sync newly created file into Monaco models for immediate cross-file IntelliSense
      syncModelToMonaco(cleaned, '', undefined);
      await queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] });
      setActivePath(cleaned);
    },
    [queryClient, syncModelToMonaco, webcontainer, workspaceId],
  );

  // Delete file from MongoDB + WebContainer
  const deleteFileByPath = useCallback(
    async (filePath: string) => {
      await apiDelete(`/api/workspaces/${workspaceId}/files?path=${encodeURIComponent(filePath)}`);
      if (webcontainer) {
        await webcontainer.fs.rm(filePath, { force: true }).catch(() => {});
      }
      if (activePath === filePath) {
        closeTab(filePath);
      } else {
        setOpenTabs((prev) => prev.filter((p) => p !== filePath));
      }
      await queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] });
    },
    [activePath, closeTab, queryClient, webcontainer, workspaceId],
  );

  // Rename a file in MongoDB, openTabs, and WebContainer
  const renameFileByPath = useCallback(
    async (oldPath: string) => {
      const next = window.prompt('Rename file to:', oldPath)?.trim().replace(/^\/+/, '');
      if (!next || next === oldPath) return;
      await apiPatch(`/api/workspaces/${workspaceId}/files/rename`, { oldPath, newPath: next });
      setOpenTabs((prev) => prev.map((p) => (p === oldPath ? next : p)));
      if (activePath === oldPath) setActivePath(next);
      await queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] });
    },
    [activePath, queryClient, workspaceId],
  );

  // Rename a folder and update all affected openTabs/activePath
  const renameFolderByPath = useCallback(
    async (oldPath: string) => {
      const next = window.prompt('Rename folder to:', oldPath)?.trim().replace(/^\/+|\/+$/g, '');
      if (!next || next === oldPath) return;
      await apiPatch(`/api/workspaces/${workspaceId}/folders/rename`, { oldPath, newPath: next });
      const prefix = `${oldPath}/`;
      setOpenTabs((prev) =>
        prev.map((p) => (p.startsWith(prefix) ? `${next}/${p.slice(prefix.length)}` : p)),
      );
      if (activePath?.startsWith(prefix)) {
        setActivePath(`${next}/${activePath.slice(prefix.length)}`);
      }
      await queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] });
    },
    [activePath, queryClient, workspaceId],
  );

  // Delete a folder recursively in MongoDB, openTabs, and WebContainer
  const deleteFolderByPath = useCallback(
    async (folderPath: string) => {
      if (!window.confirm(`Delete folder "${folderPath}" and all files inside it?`)) return;
      await apiDelete(
        `/api/workspaces/${workspaceId}/folders?path=${encodeURIComponent(folderPath)}`,
      );
      if (webcontainer) {
        await webcontainer.fs.rm(folderPath, { recursive: true, force: true }).catch(() => {});
      }
      const prefix = `${folderPath}/`;
      setOpenTabs((prev) => prev.filter((p) => !p.startsWith(prefix)));
      if (activePath?.startsWith(prefix)) {
        setActivePath(null);
        setEditorContent('');
        setIsDirty(false);
      }
      await queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] });
    },
    [activePath, queryClient, webcontainer, workspaceId],
  );

  if (!authLoading && !user) {
    void navigate({ to: '/login' });
    return null;
  }

  async function handleSave() {
    if (!activePath || saving) return;
    // Always read the live Monaco buffer value so rapid Ctrl+S / Format Document never saves stale text
    const latestContent = editorRef.current?.getValue() ?? editorContent;
    setSaving(true);
    try {
      await apiPut(`/api/workspaces/${workspaceId}/files`, {
        path: activePath,
        content: latestContent,
      });
      // Sync saved file into running WebContainer safely (ensure parent dir exists, never block save)
      if (webcontainer) {
        try {
          const lastSlash = activePath.lastIndexOf('/');
          if (lastSlash !== -1) {
            await webcontainer.fs.mkdir(activePath.slice(0, lastSlash), { recursive: true });
          }
          await webcontainer.fs.writeFile(activePath, latestContent);
        } catch (wcErr) {
          console.warn('WebContainer writeFile skipped:', wcErr);
        }
      }
      setEditorContent(latestContent);
      // Keep Monaco model in sync on save so other files see updated exports immediately
      syncModelToMonaco(activePath, latestContent, activeFile?.fileLanguage);
      setIsDirty(false);
      // Invalidate both workspace tree and cached file content so edits/formatting persist across tab switches
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] }),
        queryClient.invalidateQueries({ queryKey: ['workspace-file', workspaceId, activePath] }),
      ]);
    } catch (err) {
      console.error('Failed to save file:', err);
    } finally {
      setSaving(false);
    }
  }

  // One-click Run Project (installs dependencies if needed, then starts dev server)
  async function handleRunProject() {
    if (!webcontainer || runStatus === 'installing' || runStatus === 'starting') return;
    setTerminalOpen(true);
    try {
      let hasNodeModules = false;
      try {
        await webcontainer.fs.readdir('node_modules');
        hasNodeModules = true;
      } catch {
        hasNodeModules = false;
      }

      if (!hasNodeModules) {
        setRunStatus('installing');
        const installProc = await webcontainer.spawn('npm', ['install']);
        const exitCode = await installProc.exit;
        if (exitCode !== 0) {
          setRunStatus('idle');
          return;
        }
      }

      setRunStatus('starting');
      await webcontainer.spawn('npm', ['run', 'dev']);
      setRunStatus('running');
    } catch (err) {
      console.error('Failed to run project:', err);
      setRunStatus('idle');
    }
  }

  // Keep saveRef and filesMetaRef pointing to latest values on every render
  saveRef.current = handleSave;
  filesMetaRef.current = workspace?.files ?? [];

  // Dispose import path provider on unmount
  useEffect(() => {
    return () => {
      importProviderCleanupRef.current?.();
    };
  }, []);

  // Handle inline VS Code-style New File / New Folder submit with error feedback
  async function handleInlineCreateSubmit(e: FormEvent) {
    e.preventDefault();
    setCreateError(null);
    const raw = creatingPath.trim().replace(/^\/+|\/+$/g, '');
    if (!raw) {
      setCreatingMode(null);
      return;
    }
    const targetPath = creatingMode === 'folder' ? `${raw}/.gitkeep` : raw;
    try {
      await createFileByPath(targetPath);
      setCreatingMode(null);
      setCreatingPath('');
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create file');
    }
  }

  return (
    <>
      {/* Restrict IDE on mobile/tablet (< 1024px) with a clean Desktop Required screen */}
      <div className="flex min-h-screen flex-col items-center justify-center bg-editor px-6 text-center text-white lg:hidden">
        <div className="max-w-sm rounded-2xl border border-editor-border bg-editor-raised p-8 shadow-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal/20 text-teal-soft">
            <Monitor className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-heading text-xl font-bold text-white">Desktop Screen Required</h1>
          <p className="mt-2 text-sm text-slate-400">
            SynthCode&apos;s Monaco Editor, live terminal, and WebContainers runtime are designed for
            desktop screens (1024px or wider).
          </p>
          <Link
            to="/dashboard"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-teal px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-dark"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
        </div>
      </div>

      {/* Desktop IDE Shell (>= 1024px) */}
      <div className="hidden h-screen flex-col bg-editor text-editor-ink dark-surface lg:flex">
      {/* Top IDE Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-editor-border bg-editor-raised px-4">
        <div className="flex items-center gap-3">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Dashboard
          </Link>
          <span className="text-slate-600">/</span>
          <span className="font-heading text-sm font-semibold text-white">
            {workspace?.name ?? 'Loading...'}
          </span>
          {workspace?.category && (
            <span className="rounded bg-teal/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-teal-soft">
              {workspace.category}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {/* One-click Run button to install deps & start dev server */}
          <button
            type="button"
            onClick={handleRunProject}
            disabled={!webcontainer || runStatus === 'installing' || runStatus === 'starting'}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" />
            {runStatus === 'installing'
              ? 'Installing...'
              : runStatus === 'starting'
                ? 'Starting...'
                : runStatus === 'running'
                  ? 'Running'
                  : 'Run'}
          </button>
          {/* GitHub drawer toggle button showing linked branch */}
          <button
            type="button"
            onClick={() => setGithubOpen((prev) => !prev)}
            title="GitHub: Push, Branch & PR"
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              githubOpen
                ? 'border-teal/50 bg-teal/15 text-teal-soft'
                : 'border-editor-border text-slate-400 hover:text-white'
            }`}
          >
            <GitBranch className="h-3.5 w-3.5" />
            {workspace?.github?.branch ?? 'GitHub'}
          </button>
          <button
            type="button"
            onClick={() => setTerminalOpen((prev) => !prev)}
            title="Toggle Terminal (Ctrl+`)"
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              terminalOpen
                ? 'border-teal/50 bg-teal/15 text-teal-soft'
                : 'border-editor-border text-slate-400 hover:text-white'
            }`}
          >
            <TerminalIcon className="h-3.5 w-3.5" />
            Terminal
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!isDirty || saving}
            className="inline-flex items-center gap-1.5 rounded-md bg-teal px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-dark disabled:opacity-40 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : isDirty ? 'Save' : 'Saved'}
          </button>
        </div>
      </header>

      {/* Main Split: File Explorer + (Monaco Editor + Bottom Terminal) */}
      <div className="flex min-h-0 flex-1">
        {/* File Explorer Sidebar */}
        <aside className="flex w-64 shrink-0 flex-col border-r border-editor-border bg-editor-raised">
          <div className="flex items-center justify-between border-b border-editor-border px-3 py-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Explorer
            </span>
            {/* VS Code-style New File and New Folder buttons */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setCreatingMode('file');
                  setCreatingPath('');
                }}
                title="New File"
                className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white cursor-pointer"
              >
                <FilePlus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreatingMode('folder');
                  setCreatingPath('');
                }}
                title="New Folder"
                className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white cursor-pointer"
              >
                <FolderPlus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {/* Inline input for creating a file or folder */}
            {creatingMode && (
              <form onSubmit={handleInlineCreateSubmit} className="mb-2">
                <input
                  type="text"
                  autoFocus
                  value={creatingPath}
                  onChange={(e) => {
                    setCreatingPath(e.target.value);
                    setCreateError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setCreatingMode(null);
                      setCreateError(null);
                    }
                  }}
                  placeholder={creatingMode === 'folder' ? 'components' : 'README.md or src/utils.ts'}
                  className="w-full rounded border border-teal bg-editor px-2 py-1 font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none"
                />
                {createError && (
                  <p className="mt-1 px-1 text-[11px] text-red-400">{createError}</p>
                )}
              </form>
            )}
            {wsLoading ? (
              <p className="px-2 py-1 text-xs text-slate-500">Loading files...</p>
            ) : !workspace || workspace.files.length === 0 ? (
              <p className="px-2 py-2 text-xs text-slate-500">No files yet. Click + to create one.</p>
            ) : (
              <FileTree
                files={workspace.files}
                activePath={activePath}
                onSelect={(filePath) => openFile(filePath)}
                onCreateFileInFolder={(folderPath) => {
                  setCreatingMode('file');
                  setCreatingPath(`${folderPath}/`);
                }}
                onCreateFolderInFolder={(folderPath) => {
                  setCreatingMode('folder');
                  setCreatingPath(`${folderPath}/`);
                }}
                onRenameFile={(filePath) => void renameFileByPath(filePath)}
                onRenameFolder={(folderPath) => void renameFolderByPath(folderPath)}
                onDeleteFile={(filePath) => void deleteFileByPath(filePath)}
                onDeleteFolder={(folderPath) => void deleteFolderByPath(folderPath)}
              />
            )}
          </div>
        </aside>

        {/* Right Column: Monaco Editor (or Side-by-Side Diff) + Collapsible Bottom Terminal */}
        <div className="flex min-w-0 flex-1 flex-col bg-editor">
          <main className="flex min-h-0 flex-1 flex-col">
            {diffPath && diffData ? (
              <>
                <div className="flex h-9 shrink-0 items-center justify-between border-b border-editor-border bg-editor-raised px-4 font-mono text-xs text-slate-300">
                  <span>
                    Diff: <strong className="text-white">{diffData.path}</strong>{' '}
                    <span className="text-slate-400">(GitHub HEAD ↔ Workspace)</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setDiffPath(null)}
                    className="rounded px-2 py-0.5 text-xs text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    Close Diff
                  </button>
                </div>
                <div className="min-h-0 flex-1">
                  <DiffEditor
                    height="100%"
                    theme="vs-dark"
                    language={toMonacoLanguage(activeFile?.fileLanguage)}
                    original={diffData.oldContent}
                    modified={diffData.newContent}
                    options={{
                      readOnly: true,
                      fontFamily: "'Fira Code Variable', ui-monospace, monospace",
                      fontLigatures: true,
                      fontSize: 13,
                      minimap: { enabled: false },
                    }}
                  />
                </div>
              </>
            ) : activePath ? (
              <>
                {/* VS Code-style Multi-Tab Bar */}
                <div className="flex h-9 shrink-0 items-center overflow-x-auto border-b border-editor-border bg-editor-raised font-mono text-xs">
                  {openTabs.map((tabPath) => {
                    const isActiveTab = tabPath === activePath;
                    const fileName = tabPath.split('/').pop() ?? tabPath;
                    return (
                      <div
                        key={tabPath}
                        className={`group flex h-full shrink-0 items-center gap-2 border-r border-editor-border px-3 transition-colors ${
                          isActiveTab
                            ? 'bg-editor text-white border-t-2 border-t-teal'
                            : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActivePath(tabPath)}
                          title={tabPath}
                          className="flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{fileName}</span>
                          {isActiveTab && isDirty && (
                            <span className="h-2 w-2 rounded-full bg-teal" title="Unsaved changes" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => closeTab(tabPath)}
                          title={`Close ${fileName}`}
                          className="rounded p-0.5 text-slate-500 hover:bg-white/10 hover:text-white cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="min-h-0 flex-1">
                  <Editor
                    height="100%"
                    theme="vs-dark"
                    path={`file:///${activePath}`}
                    language={toMonacoLanguage(activeFile?.fileLanguage)}
                    value={editorContent}
                    beforeMount={(monaco) => {
                      monacoRef.current = monaco;
                      // Enable eager cross-file model sync + React JSX + modern TS resolution in Monaco
                      monaco.languages.typescript.typescriptDefaults.setEagerModelSync(true);
                      monaco.languages.typescript.javascriptDefaults.setEagerModelSync(true);
                      monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
                        target: monaco.languages.typescript.ScriptTarget.ESNext,
                        module: monaco.languages.typescript.ModuleKind.ESNext,
                        moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
                        jsx: monaco.languages.typescript.JsxEmit.ReactJSX,
                        allowJs: true,
                        allowNonTsExtensions: true,
                        esModuleInterop: true,
                        noEmit: true,
                      });
                      // Disable false semantic errors (missing @types/react in browser) while keeping syntax validation & IntelliSense
                      monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
                        noSemanticValidation: true,
                        noSyntaxValidation: false,
                      });
                    }}
                    onChange={(val) => {
                      setEditorContent(val ?? '');
                      setIsDirty(true);
                    }}
                    onMount={(editor, monaco) => {
                      monacoRef.current = monaco;
                      editorRef.current = editor;
                      // Register VS Code-style relative import path suggestions (from "./..." / "../...")
                      importProviderCleanupRef.current?.();
                      importProviderCleanupRef.current = registerImportPathProvider(
                        monaco,
                        () => filesMetaRef.current,
                      );
                      // Sync all cached workspace files into Monaco as soon as editor mounts
                      for (const f of workspaceFilesCache) {
                        syncModelToMonaco(f.filePath, f.fileContent, f.fileLanguage);
                      }
                      // Call saveRef.current() so Ctrl+S always saves the latest file & content
                      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
                        void saveRef.current();
                      });
                    }}
                    options={{
                      fontFamily: "'Fira Code Variable', ui-monospace, monospace",
                      fontLigatures: true,
                      fontSize: 14,
                      minimap: { enabled: false },
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                      padding: { top: 14 },
                      quickSuggestions: true,
                      suggestOnTriggerCharacters: true,
                    }}
                  />
                </div>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
                Select a file from the Explorer to start editing.
              </div>
            )}
          </main>

          {/* Fixed-height wrapper so xterm FitAddon calculates rows/cols properly */}
          {terminalOpen && (
            <div className="h-56 shrink-0 border-t border-editor-border bg-editor-raised p-1">
              <IdeTerminal />
            </div>
          )}
        </div>

        {/* GitHub Slide-Over Drawer */}
        {githubOpen && (
          <GithubDrawer
            workspaceId={workspaceId}
            workspaceName={workspace?.name ?? 'workspace'}
            github={workspace?.github ?? null}
            onOpenDiff={(filePath) => setDiffPath(filePath)}
            onClose={() => setGithubOpen(false)}
          />
        )}

        {/* Live Preview pane shown automatically when dev server starts in WebContainer */}
        {previewUrl && (
          <aside className="flex w-[40%] shrink-0 flex-col border-l border-editor-border bg-white">
            <div className="flex h-9 items-center justify-between border-b border-line bg-paper px-3 font-mono text-xs text-slate">
              <span className="truncate">{previewUrl}</span>
              <button
                type="button"
                onClick={() => setPreviewUrl(null)}
                className="ml-2 text-xs text-slate hover:text-ink cursor-pointer"
              >
                Close
              </button>
            </div>
            <iframe src={previewUrl} title="Live Preview" className="h-full w-full border-0" />
          </aside>
        )}
      </div>

      {/* Bottom Status Bar */}
      <footer className="flex h-7 shrink-0 items-center justify-between border-t border-editor-border bg-editor-raised px-4 font-mono text-[11px] text-slate-400">
        <span>{activePath ?? 'No file open'}</span>
        <span>{activeFile?.fileLanguage ?? 'plaintext'} · Fira Code · UTF-8 · Ctrl+` Terminal</span>
      </footer>
    </div>
    </>
  );
}
