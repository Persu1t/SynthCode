// Added by AI: VS Code-style collapsible FileTree with full File & Folder CRUD actions
import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FilePlus,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  Trash2,
} from 'lucide-react';
import { buildFileTree, type FileTreeNode, type WorkspaceFileMeta } from './buildFileTree';

interface FileTreeProps {
  files: WorkspaceFileMeta[];
  activePath: string | null;
  onSelect: (filePath: string) => void;
  onCreateFileInFolder?: (folderPath: string) => void;
  onCreateFolderInFolder?: (folderPath: string) => void;
  onRenameFile?: (filePath: string) => void;
  onRenameFolder?: (folderPath: string) => void;
  onDeleteFile?: (filePath: string) => void;
  onDeleteFolder?: (folderPath: string) => void;
}

export function FileTree({
  files,
  activePath,
  onSelect,
  onCreateFileInFolder,
  onCreateFolderInFolder,
  onRenameFile,
  onRenameFolder,
  onDeleteFile,
  onDeleteFolder,
}: FileTreeProps) {
  const tree = useMemo(() => buildFileTree(files), [files]);

  // Expand top-level folders by default so files like src/App.tsx are immediately visible
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const file of files) {
      const firstSlash = file.filePath.indexOf('/');
      if (firstSlash !== -1) {
        initial[file.filePath.slice(0, firstSlash)] = true;
      }
    }
    return initial;
  });

  function toggleFolder(path: string) {
    setExpanded((prev) => ({ ...prev, [path]: !(prev[path] ?? true) }));
  }

  function renderNode(node: FileTreeNode, depth: number) {
    const paddingLeft = `${depth * 14 + 8}px`;

    if (node.type === 'folder') {
      const isOpen = expanded[node.path] ?? true;
      return (
        <div key={node.path}>
          <div className="group flex items-center rounded-md hover:bg-white/5">
            <button
              type="button"
              onClick={() => toggleFolder(node.path)}
              style={{ paddingLeft }}
              className="flex min-w-0 flex-1 items-center gap-1.5 py-1 pr-1 text-left font-mono text-xs text-slate-300 group-hover:text-white transition-colors cursor-pointer"
            >
              {isOpen ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              )}
              {isOpen ? (
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-teal" />
              ) : (
                <Folder className="h-3.5 w-3.5 shrink-0 text-teal" />
              )}
              <span className="truncate font-medium">{node.name}</span>
            </button>
            {/* Added by AI: Folder CRUD hover actions */}
            <div className="mr-1 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              {onCreateFileInFolder && (
                <button
                  type="button"
                  onClick={() => {
                    setExpanded((prev) => ({ ...prev, [node.path]: true }));
                    onCreateFileInFolder(node.path);
                  }}
                  title={`New file in ${node.path}`}
                  className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <FilePlus className="h-3 w-3" />
                </button>
              )}
              {onCreateFolderInFolder && (
                <button
                  type="button"
                  onClick={() => {
                    setExpanded((prev) => ({ ...prev, [node.path]: true }));
                    onCreateFolderInFolder(node.path);
                  }}
                  title={`New subfolder in ${node.path}`}
                  className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <FolderPlus className="h-3 w-3" />
                </button>
              )}
              {onRenameFolder && (
                <button
                  type="button"
                  onClick={() => onRenameFolder(node.path)}
                  title={`Rename folder ${node.path}`}
                  className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              )}
              {onDeleteFolder && (
                <button
                  type="button"
                  onClick={() => onDeleteFolder(node.path)}
                  title={`Delete folder ${node.path}`}
                  className="rounded p-1 text-slate-400 hover:bg-red-500/20 hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
          {isOpen && <div>{node.children.map((child) => renderNode(child, depth + 1))}</div>}
        </div>
      );
    }

    const isActive = node.path === activePath;
    return (
      <div
        key={node.path}
        className={`group flex items-center rounded-md transition-colors ${
          isActive
            ? 'bg-teal/20 text-white border-l-2 border-teal'
            : 'text-slate-300 hover:bg-white/5 hover:text-white'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelect(node.path)}
          style={{ paddingLeft: `${depth * 14 + 22}px` }}
          className="flex min-w-0 flex-1 items-center gap-2 py-1 pr-1 text-left font-mono text-xs cursor-pointer"
        >
          <FileCode2 className="h-3.5 w-3.5 shrink-0 text-teal/80" />
          <span className="truncate">{node.name}</span>
        </button>
        {/* Added by AI: File rename & delete hover actions */}
        <div className="mr-1 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          {onRenameFile && (
            <button
              type="button"
              onClick={() => onRenameFile(node.path)}
              title={`Rename ${node.path}`}
              className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <Pencil className="h-3 w-3" />
            </button>
          )}
          {onDeleteFile && (
            <button
              type="button"
              onClick={() => onDeleteFile(node.path)}
              title={`Delete ${node.path}`}
              className="rounded p-1 text-slate-400 hover:bg-red-500/20 hover:text-red-400 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return <div className="space-y-0.5">{tree.map((node) => renderNode(node, 0))}</div>;
}
