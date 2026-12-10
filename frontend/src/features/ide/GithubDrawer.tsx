// Added by AI: Dark Obsidian slide-over GitHub drawer for the IDE (Connect, Create Repo, Create Branch, Commit & Push)
import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DownloadCloud, ExternalLink, FileDiff, GitBranch, Github, RefreshCw, UploadCloud, X } from 'lucide-react';
import { apiGet, apiPost, ApiError } from '@/services/api';

export interface WorkspaceGithubMeta {
  owner: string;
  repo: string;
  branch: string;
  htmlUrl: string;
}

interface GithubDrawerProps {
  workspaceId: string;
  workspaceName: string;
  github: WorkspaceGithubMeta | null;
  onOpenDiff?: (filePath: string) => void;
  onClose: () => void;
}

export function GithubDrawer({ workspaceId, workspaceName, github, onOpenDiff, onClose }: GithubDrawerProps) {
  const queryClient = useQueryClient();

  const { data: ghStatus } = useQuery({
    queryKey: ['github-status'],
    queryFn: ({ signal }) => apiGet<{ connected: boolean; username: string | null }>('/api/github/status', signal),
  });

  // Added by AI: Track changed files (added/modified/deleted) against GitHub branch HEAD
  const {
    data: changesData,
    isFetching: changesLoading,
    refetch: refetchChanges,
  } = useQuery({
    queryKey: ['github-changes', workspaceId],
    queryFn: ({ signal }) =>
      apiGet<{ branch: string; changes: Array<{ path: string; status: 'added' | 'modified' | 'deleted' }> }>(
        `/api/github/workspaces/${workspaceId}/changes`,
        signal,
      ),
    enabled: Boolean(ghStatus?.connected && github),
  });

  const [repoName, setRepoName] = useState(workspaceName.toLowerCase().replace(/[^a-z0-9-_]/g, '-'));
  const [isPrivate, setIsPrivate] = useState(false);
  const [branchName, setBranchName] = useState('');
  const [commitMessage, setCommitMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ text: string; url?: string } | null>(null);

  // Added by AI: 1-click GitHub OAuth redirect (returns straight back to this workspace)
  async function handleOAuthConnect() {
    setError(null);
    setBusy(true);
    try {
      const returnTo = `/workspace/${workspaceId}`;
      const { url } = await apiGet<{ url: string }>(
        `/api/github/oauth/url?returnTo=${encodeURIComponent(returnTo)}`,
      );
      window.location.href = url;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to start GitHub OAuth');
      setBusy(false);
    }
  }

  async function handleCreateRepo(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await apiPost<{ repoUrl: string; fileCount: number }>(
        `/api/github/workspaces/${workspaceId}/create-repo`,
        {
          repoName,
          isPrivate,
          commitMessage: commitMessage.trim() || 'Initial commit from SynthCode',
        },
      );
      setCommitMessage('');
      setSuccess({ text: `Created repo & pushed ${res.fileCount} files!`, url: res.repoUrl });
      await queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create repository');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateBranch(e: FormEvent) {
    e.preventDefault();
    if (!branchName.trim()) return;
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await apiPost<{ branch: string }>(
        `/api/github/workspaces/${workspaceId}/branches`,
        { branchName: branchName.trim() },
      );
      setBranchName('');
      setSuccess({ text: `Switched to new branch "${res.branch}"` });
      await queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create branch');
    } finally {
      setBusy(false);
    }
  }

  async function handlePush(e: FormEvent) {
    e.preventDefault();
    if (!commitMessage.trim()) return;
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await apiPost<{ commitSha: string; branch: string; compareUrl: string }>(
        `/api/github/workspaces/${workspaceId}/push`,
        { commitMessage: commitMessage.trim() },
      );
      setCommitMessage('');
      setSuccess({
        text: `Pushed commit ${res.commitSha.slice(0, 7)} to ${res.branch}`,
        url: res.compareUrl,
      });
      await refetchChanges();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to push changes');
    } finally {
      setBusy(false);
    }
  }

  // Added by AI: Pull latest files from GitHub branch into workspace & refresh queries
  async function handlePull() {
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await apiPost<{ pulledCount: number; branch: string }>(
        `/api/github/workspaces/${workspaceId}/pull`,
      );
      setSuccess({ text: `Pulled ${res.pulledCount} files from ${res.branch}` });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] }),
        queryClient.invalidateQueries({ queryKey: ['workspace-file', workspaceId] }),
        refetchChanges(),
      ]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to pull latest changes');
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-editor-border bg-editor-raised text-editor-ink">
      <div className="flex h-10 items-center justify-between border-b border-editor-border px-4">
        <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white">
          <Github className="h-4 w-4 text-teal" />
          GitHub
        </span>
        <button type="button" onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-red-300">
            {error}
          </div>
        )}
        {success && (
          <div className="rounded-lg border border-teal/40 bg-teal/15 p-3 text-teal-soft space-y-1.5">
            <p>{success.text}</p>
            {success.url && (
              <a
                href={success.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold underline hover:text-white"
              >
                Open on GitHub <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}

        {!ghStatus?.connected ? (
          <div className="space-y-3">
            <p className="text-slate-300">
              Connect your GitHub account with 1 click to push templates to a new repo, create branches, and open PRs.
            </p>
            <button
              type="button"
              onClick={handleOAuthConnect}
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-teal px-3 py-2.5 font-semibold text-white hover:bg-teal-dark disabled:opacity-50 cursor-pointer"
            >
              <Github className="h-4 w-4" />
              {busy ? 'Redirecting to GitHub...' : 'Connect with GitHub'}
            </button>
          </div>
        ) : !github ? (
          <form onSubmit={handleCreateRepo} className="space-y-3">
            <p className="text-slate-400">
              Connected as <span className="font-semibold text-white">@{ghStatus.username}</span>
            </p>
            <h3 className="text-sm font-semibold text-white">Push to New GitHub Repo</h3>
            <div>
              <label className="block text-slate-400 mb-1">Repository name</label>
              <input
                type="text"
                required
                value={repoName}
                onChange={(e) => setRepoName(e.target.value)}
                className="w-full rounded-md border border-editor-border bg-editor px-3 py-2 font-mono text-xs text-white focus:border-teal focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Initial commit message</label>
              <input
                type="text"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder="Initial commit from SynthCode"
                className="w-full rounded-md border border-editor-border bg-editor px-3 py-2 text-xs text-white focus:border-teal focus:outline-none"
              />
            </div>
            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="accent-teal"
              />
              Private repository
            </label>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-teal px-3 py-2 font-semibold text-white hover:bg-teal-dark disabled:opacity-50 cursor-pointer"
            >
              <UploadCloud className="h-4 w-4" />
              {busy ? 'Creating & Pushing...' : 'Create Repo & Push'}
            </button>
          </form>
        ) : (
          <div className="space-y-5">
            {/* Linked Repo Info + Pull Latest */}
            <div className="rounded-lg border border-editor-border bg-editor p-3 space-y-2.5">
              <div className="space-y-1">
                <a
                  href={github.htmlUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-mono font-semibold text-white hover:text-teal-soft"
                >
                  {github.owner}/{github.repo}
                  <ExternalLink className="h-3 w-3" />
                </a>
                <div className="flex items-center gap-1.5 text-slate-400">
                  <GitBranch className="h-3.5 w-3.5 text-teal" />
                  <span>
                    Branch: <strong className="text-teal-soft">{github.branch}</strong>
                  </span>
                </div>
              </div>
              {/* Added by AI: Pull Latest button */}
              <button
                type="button"
                onClick={handlePull}
                disabled={busy}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-editor-border bg-editor-raised px-2.5 py-1.5 font-semibold text-slate-200 hover:border-teal hover:text-white disabled:opacity-50 cursor-pointer"
              >
                <DownloadCloud className="h-3.5 w-3.5 text-teal" />
                {busy ? 'Syncing...' : `Pull Latest (${github.branch})`}
              </button>
            </div>

            {/* Added by AI: VS Code-style File Changes (M / A / D) with click-to-diff */}
            <div className="space-y-2 border-t border-editor-border pt-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-white">
                  Changes ({changesData?.changes.length ?? 0})
                </h3>
                <button
                  type="button"
                  onClick={() => void refetchChanges()}
                  title="Refresh changes"
                  className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${changesLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
              {changesLoading ? (
                <p className="text-slate-500">Checking diff against {github.branch}...</p>
              ) : !changesData || changesData.changes.length === 0 ? (
                <p className="text-slate-500">Working tree clean — no changes.</p>
              ) : (
                <div className="max-h-44 space-y-1 overflow-y-auto">
                  {changesData.changes.map((c) => {
                    const badge =
                      c.status === 'added'
                        ? { letter: 'A', cls: 'text-emerald-400' }
                        : c.status === 'deleted'
                          ? { letter: 'D', cls: 'text-red-400' }
                          : { letter: 'M', cls: 'text-amber-400' };
                    return (
                      <button
                        key={c.path}
                        type="button"
                        onClick={() => onOpenDiff?.(c.path)}
                        title={`View diff for ${c.path}`}
                        className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left font-mono text-[11px] text-slate-300 hover:bg-white/5 hover:text-white cursor-pointer"
                      >
                        <span className="inline-flex min-w-0 items-center gap-1.5">
                          <FileDiff className="h-3 w-3 shrink-0 text-slate-400" />
                          <span className="truncate">{c.path}</span>
                        </span>
                        <span className={`shrink-0 font-bold ${badge.cls}`}>{badge.letter}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Commit & Push */}
            <form onSubmit={handlePush} className="space-y-2.5">
              <h3 className="font-semibold text-white">Commit &amp; Push</h3>
              <input
                type="text"
                required
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder="feat: update component"
                className="w-full rounded-md border border-editor-border bg-editor px-3 py-2 text-xs text-white focus:border-teal focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-teal px-3 py-2 font-semibold text-white hover:bg-teal-dark disabled:opacity-50 cursor-pointer"
              >
                <UploadCloud className="h-4 w-4" />
                {busy ? 'Pushing...' : `Push to ${github.branch}`}
              </button>
            </form>

            {/* Create Branch */}
            <form onSubmit={handleCreateBranch} className="space-y-2.5 border-t border-editor-border pt-4">
              <h3 className="font-semibold text-white">Create New Branch</h3>
              <input
                type="text"
                required
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                placeholder="feat/my-contribution"
                className="w-full rounded-md border border-editor-border bg-editor px-3 py-2 font-mono text-xs text-white focus:border-teal focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-editor-border bg-editor px-3 py-2 font-semibold text-slate-200 hover:border-teal hover:text-white disabled:opacity-50 cursor-pointer"
              >
                <GitBranch className="h-3.5 w-3.5" />
                {busy ? 'Creating...' : 'Create & Switch Branch'}
              </button>
            </form>
          </div>
        )}
      </div>
    </aside>
  );
}
