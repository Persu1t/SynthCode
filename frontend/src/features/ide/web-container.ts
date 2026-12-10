import { WebContainer, type FileSystemTree } from '@webcontainer/api';

let bootPromise: Promise<WebContainer> | null = null;

export function getWebContainer(): Promise<WebContainer> {
  if (!bootPromise) {
    bootPromise = WebContainer.boot();
  }
  return bootPromise;
}

// Convert your flat workspace files [{ filePath, fileContent }] into WebContainer's FileSystemTree
export function toFileSystemTree(
  files: Array<{ filePath: string; fileContent: string }>,
): FileSystemTree {
  const tree: FileSystemTree = {};
  for (const file of files) {
    const parts = file.filePath.split('/').filter(Boolean);
    let current = tree;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (i === parts.length - 1) {
        current[part] = { file: { contents: file.fileContent } };
      } else {
        if (!current[part]) current[part] = { directory: {} };
        current = (current[part] as { directory: FileSystemTree }).directory;
      }
    }
  }
  return tree;
}