// Added by AI: Monaco CompletionItemProvider for relative import path suggestions (e.g. import X from "../component/button")
import type { Monaco } from '@monaco-editor/react';
import type { WorkspaceFileMeta } from './buildFileTree';

function computeRelativeImportPath(fromFile: string, toFile: string): string {
  const fromParts = fromFile.split('/').slice(0, -1); // directory of current file
  const toParts = toFile.split('/');

  let common = 0;
  while (common < fromParts.length && common < toParts.length - 1 && fromParts[common] === toParts[common]) {
    common++;
  }

  const upCount = fromParts.length - common;
  const prefix = upCount === 0 ? './' : '../'.repeat(upCount);
  const rest = toParts.slice(common).join('/');

  // Strip .ts/.tsx/.js/.jsx extensions for clean TS/JS imports
  return (prefix + rest).replace(/\.(tsx?|jsx?|mts|cts)$/, '');
}

export function registerImportPathProvider(
  monaco: Monaco,
  getFiles: () => WorkspaceFileMeta[],
) {
  const languages = ['typescript', 'javascript'];
  const disposables = languages.map((lang) =>
    monaco.languages.registerCompletionItemProvider(lang, {
      triggerCharacters: ['/', '.', '"', "'"],
      provideCompletionItems(
        model: Parameters<Parameters<Monaco['languages']['registerCompletionItemProvider']>[1]['provideCompletionItems']>[0],
        position: Parameters<Parameters<Monaco['languages']['registerCompletionItemProvider']>[1]['provideCompletionItems']>[1],
      ) {
        const lineUntilCursor = model.getValueInRange({
          startLineNumber: position.lineNumber,
          startColumn: 1,
          endLineNumber: position.lineNumber,
          endColumn: position.column,
        });

        // Match: import ... from "...  OR  export ... from "...  OR  import("...
        const match = lineUntilCursor.match(/(?:from\s+|import\s*\()\s*['"]([^'"]*)$/);
        if (!match) return { suggestions: [] };

        const typedPath = match[1];
        const currentFile = model.uri.path.replace(/^\/+/, '');
        const startColumn = position.column - typedPath.length;

        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn,
          endColumn: position.column,
        };

        const suggestions = getFiles()
          .filter((f) => f.filePath !== currentFile && !f.filePath.endsWith('/.gitkeep') && f.filePath !== '.gitkeep')
          .map((f) => {
            const rel = computeRelativeImportPath(currentFile, f.filePath);
            return {
              label: rel,
              kind: monaco.languages.CompletionItemKind.File,
              detail: f.filePath,
              insertText: rel,
              range,
            };
          });

        return { suggestions };
      },
    }),
  );

  return () => disposables.forEach((d) => d.dispose());
}
