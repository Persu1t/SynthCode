// Added by AI: Unit tests for buildFileTree
import { describe, expect, it } from 'vitest';
import { buildFileTree } from './buildFileTree';

describe('buildFileTree', () => {
  it('groups nested paths into folders sorted before files', () => {
    const tree = buildFileTree([
      { id: '1', filePath: 'package.json', fileLanguage: 'json', sizeBytes: 100, updatedAt: '' },
      { id: '2', filePath: 'src/main.tsx', fileLanguage: 'tsx', sizeBytes: 50, updatedAt: '' },
      { id: '3', filePath: 'src/App.tsx', fileLanguage: 'tsx', sizeBytes: 80, updatedAt: '' },
      { id: '4', filePath: 'index.html', fileLanguage: 'html', sizeBytes: 40, updatedAt: '' },
    ]);

    expect(tree.map((n) => `${n.type}:${n.name}`)).toEqual([
      'folder:src',
      'file:index.html',
      'file:package.json',
    ]);
    expect(tree[0].children.map((n) => n.name)).toEqual(['App.tsx', 'main.tsx']);
  });
});
