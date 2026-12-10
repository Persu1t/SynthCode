// Added by AI: Workspace Dashboard (Crisp White + Deep Teal/Electric Indigo) with Templates & ZIP Upload
import { useState, type FormEvent } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FolderCode,
  FolderPlus,
  Github,
  Upload,
  Trash2,
  LogOut,
  Sparkles,
  FileCode2,
  X,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/features/auth/AuthContext';
import { apiDelete, apiGet, apiPost, apiUpload, ApiError } from '@/services/api';

interface WorkspaceSummary {
  id: string;
  name: string;
  description?: string;
  source: 'blank' | 'template' | 'upload';
  templateId: string | null;
  category: 'frontend' | 'backend' | 'fullstack' | null;
  fileCount: number;
  totalBytes: number;
  updatedAt: string;
}

interface TemplateSummary {
  id: string;
  name: string;
  category: 'frontend' | 'backend' | 'fullstack';
  description: string;
  techStack: string[];
  defaultFile: string;
}

export const Route = createFileRoute('/dashboard')({
  component: DashboardPage,
});

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function DashboardPage() {
  const { user, isLoading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [modal, setModal] = useState<'template' | 'zip' | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'frontend' | 'backend' | 'fullstack'>('all');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: ghStatus } = useQuery({
    queryKey: ['github-status'],
    queryFn: ({ signal }) => apiGet<{ connected: boolean; username: string | null }>('/api/github/status', signal),
    enabled: !!user,
  });

  const { data: workspaces = [], isLoading: wsLoading } = useQuery({
    queryKey: ['workspaces'],
    queryFn: ({ signal }) => apiGet<WorkspaceSummary[]>('/api/workspaces', signal),
    enabled: !!user,
  });

  const { data: templates = [] } = useQuery({
    queryKey: ['templates'],
    queryFn: ({ signal }) => apiGet<TemplateSummary[]>('/api/templates', signal),
    enabled: !!user,
  });

  if (!authLoading && !user) {
    void navigate({ to: '/login' });
    return null;
  }

  const filteredTemplates =
    categoryFilter === 'all'
      ? templates
      : templates.filter((t) => t.category === categoryFilter);

  async function handleCreateFromTemplate(e: FormEvent) {
    e.preventDefault();
    setActionError(null);
    setSubmitting(true);
    try {
      const created = await apiPost<{ id: string }>('/api/workspaces', {
        name: workspaceName.trim() || 'Untitled Workspace',
        source: selectedTemplateId ? 'template' : 'blank',
        templateId: selectedTemplateId || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      setModal(null);
      setWorkspaceName('');
      await navigate({ to: '/workspace/$workspaceId', params: { workspaceId: created.id } });
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to create workspace.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUploadZip(e: FormEvent) {
    e.preventDefault();
    if (!zipFile) return;
    setActionError(null);
    setSubmitting(true);
    try {
      const created = await apiPost<{ id: string }>('/api/workspaces', {
        name: workspaceName.trim() || zipFile.name.replace(/\.zip$/i, ''),
        source: 'upload',
      });
      const formData = new FormData();
      formData.append('file', zipFile);
      await apiUpload(`/api/workspaces/${created.id}/upload-zip`, formData);
      await queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      setModal(null);
      setWorkspaceName('');
      setZipFile(null);
      await navigate({ to: '/workspace/$workspaceId', params: { workspaceId: created.id } });
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'ZIP upload failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    await apiDelete(`/api/workspaces/${id}`);
    await queryClient.invalidateQueries({ queryKey: ['workspaces'] });
  }

  // Added by AI: 1-click GitHub OAuth redirect from Dashboard
  async function handleConnectGithubOAuth() {
    setActionError(null);
    setSubmitting(true);
    try {
      const { url } = await apiGet<{ url: string }>('/api/github/oauth/url?returnTo=/dashboard');
      window.location.href = url;
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Failed to start GitHub OAuth.');
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-panel text-ink">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <Logo />
          </Link>

          <div className="flex items-center gap-4">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-indigo-soft px-3 py-1 text-xs font-semibold text-indigo">
              <Sparkles className="h-3.5 w-3.5" />
              Gemini AI Ready
            </span>
            <span className="text-sm font-medium text-slate">{user?.username}</span>
            <button
              type="button"
              onClick={() => logout().then(() => navigate({ to: '/login' }))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-slate hover:border-teal hover:text-teal transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        {/* Header & Primary Actions */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-ink">Your Workspaces</h1>
            <p className="mt-1 text-sm text-slate">
              Launch a starter template or upload a local project `.zip` into the SynthCode IDE.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {/* Added by AI: Connect GitHub status / 1-click OAuth button */}
            {ghStatus?.connected ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo/30 bg-indigo-soft px-3.5 py-2.5 text-xs font-semibold text-indigo">
                <Github className="h-4 w-4" />
                GitHub: @{ghStatus.username}
              </span>
            ) : (
              <button
                type="button"
                onClick={handleConnectGithubOAuth}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink hover:border-indigo hover:text-indigo transition-colors cursor-pointer"
              >
                <Github className="h-4 w-4" />
                Connect GitHub
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setModal('zip');
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink hover:border-teal hover:text-teal transition-colors cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              Upload ZIP
            </button>
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setModal('template');
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-teal px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-dark transition-colors cursor-pointer"
            >
              <FolderPlus className="h-4 w-4" />
              New Workspace
            </button>
          </div>
        </div>

        {/* Workspaces Grid */}
        <div className="mt-8">
          {wsLoading ? (
            <p className="text-sm text-slate">Loading workspaces...</p>
          ) : workspaces.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-paper p-12 text-center">
              <FolderCode className="mx-auto h-10 w-10 text-teal" />
              <h2 className="mt-4 text-lg font-semibold text-ink">No workspaces yet</h2>
              <p className="mt-1 text-sm text-slate">
                Pick a React, Angular, Node/Express, MERN, or Next.js template — or upload a `.zip`.
              </p>
              <button
                type="button"
                onClick={() => setModal('template')}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-white hover:bg-teal-dark cursor-pointer"
              >
                <FolderPlus className="h-4 w-4" />
                Create your first workspace
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {workspaces.map((ws) => (
                <div
                  key={ws.id}
                  className="group flex flex-col justify-between rounded-xl border border-line bg-white p-5 shadow-xs hover:border-teal/60 transition-all"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-soft text-teal">
                          <FileCode2 className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-ink">{ws.name}</h3>
                          <span className="text-xs capitalize text-slate">
                            {ws.category ?? ws.source}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDelete(ws.id)}
                        title="Delete workspace"
                        className="rounded-md p-1.5 text-slate opacity-0 group-hover:opacity-100 hover:bg-red-50 hover:text-red-600 transition-all cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {ws.description && (
                      <p className="mt-3 text-xs text-slate line-clamp-2">{ws.description}</p>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-line pt-3 text-xs text-slate">
                    <span>
                      {ws.fileCount} files · {formatBytes(ws.totalBytes)}
                    </span>
                    <Link
                      to="/workspace/$workspaceId"
                      params={{ workspaceId: ws.id }}
                      className="font-semibold text-teal hover:text-teal-dark"
                    >
                      Open IDE →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Modal: Create from Template */}
      {modal === 'template' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-ink">Create Workspace</h2>
              <button type="button" onClick={() => setModal(null)} className="text-slate hover:text-ink cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateFromTemplate} className="mt-5 space-y-5">
              {actionError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                  {actionError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-ink">Workspace name</label>
                <input
                  type="text"
                  required
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder="e.g. synthcode-demo"
                  className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3.5 py-2 text-sm focus:border-teal focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-ink">Starter Template (optional)</label>
                  <div className="flex gap-1.5">
                    {(['all', 'frontend', 'backend', 'fullstack'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize cursor-pointer ${
                          categoryFilter === cat
                            ? 'bg-teal text-white'
                            : 'bg-paper text-slate hover:text-ink'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3 grid max-h-60 gap-2.5 overflow-y-auto sm:grid-cols-2">
                  {filteredTemplates.map((tpl) => {
                    const active = selectedTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSelectedTemplateId(active ? '' : tpl.id)}
                        className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-teal bg-teal-soft/50 ring-1 ring-teal'
                            : 'border-line bg-white hover:border-teal/50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-ink">{tpl.name}</span>
                          <span className="rounded bg-indigo-soft px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo">
                            {tpl.category}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate line-clamp-2">{tpl.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-slate hover:text-ink cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-white hover:bg-teal-dark disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Creating...' : 'Create & Open IDE'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Upload ZIP */}
      {modal === 'zip' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-ink">Upload Local Project (.zip)</h2>
              <button type="button" onClick={() => setModal(null)} className="text-slate hover:text-ink cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUploadZip} className="mt-5 space-y-4">
              {actionError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                  {actionError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-ink">Workspace name (optional)</label>
                <input
                  type="text"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder="Defaults to ZIP filename"
                  className="mt-1.5 w-full rounded-lg border border-line bg-paper px-3.5 py-2 text-sm focus:border-teal focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-ink">Project .zip archive</label>
                <input
                  type="file"
                  accept=".zip,application/zip"
                  required
                  onChange={(e) => setZipFile(e.target.files?.[0] ?? null)}
                  className="mt-1.5 block w-full rounded-lg border border-dashed border-line bg-paper p-4 text-sm text-slate file:mr-3 file:rounded-md file:border-0 file:bg-teal file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-teal-dark"
                />
                <p className="mt-1.5 text-xs text-slate">
                  `node_modules/`, `.git/`, and binary files are skipped automatically.
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-slate hover:text-ink cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !zipFile}
                  className="rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-white hover:bg-teal-dark disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Uploading...' : 'Upload & Open IDE'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
