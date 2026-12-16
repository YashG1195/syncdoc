import { describe, expect, test } from '@jest/globals';
import mongoose from 'mongoose';
import { Document, validateAstTree } from '../models/Document.js';

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const block = (n, type, attrs = {}, children = []) => ({
  id: uuid(n),
  type,
  content: '',
  attrs,
  children,
});

function validTree() {
  return block(1, 'list', { documentRoot: true }, [
    block(2, 'heading', { level: 1 }),
    block(3, 'paragraph'),
    block(4, 'codeBlock', { language: 'javascript' }),
    block(5, 'list', { ordered: false }, [
      block(6, 'paragraph', { listItem: true }, [
        block(7, 'list', { ordered: true }, [
          block(8, 'paragraph', { listItem: true }),
        ]),
      ]),
    ]),
  ]);
}

describe('Document AST validation', () => {
  test('accepts a valid nested document tree', () => {
    expect(validateAstTree(validTree())).toBe(true);
  });

  test('rejects duplicate IDs anywhere in the tree', () => {
    const tree = block(1, 'list', { documentRoot: true }, [block(2, 'paragraph'), block(2, 'codeBlock')]);
    expect(() => validateAstTree(tree)).toThrow(/duplicates block id/);
  });

  test('rejects types outside the allowed enum', () => {
    expect(() => validateAstTree(block(1, 'quote'))).toThrow(/type "quote" is invalid/);
  });

  test('rejects children on non-container blocks', () => {
    const tree = block(1, 'list', { documentRoot: true }, [
      block(2, 'heading', {}, [block(3, 'paragraph')]),
    ]);
    expect(() => validateAstTree(tree)).toThrow(/heading\) cannot have children/);
  });

  test('rejects inconsistent list parent-child relationships', () => {
    const tree = block(1, 'list', { documentRoot: true }, [
      block(2, 'list', {}, [block(3, 'heading')]),
    ]);
    expect(() => validateAstTree(tree)).toThrow(/must be a list item paragraph or nested list/);
  });

  test('rejects trees deeper than six blocks', () => {
    let tree = block(7, 'paragraph', { listItem: true });
    for (let id = 6; id >= 1; id -= 1) {
      tree = block(id, 'list', { documentRoot: id === 1 }, [tree]);
    }
    expect(() => validateAstTree(tree)).toThrow(/maximum AST depth of 6/);
  });

  test('runs the recursive validator from the Mongoose save hook', async () => {
    const root = block(1, 'list', { documentRoot: true }, [block(2, 'paragraph'), block(2, 'codeBlock')]);
    const document = new Document({
      title: 'Invalid duplicate IDs',
      owner: new mongoose.Types.ObjectId(),
      root,
    });
    await expect(document.save()).rejects.toThrow(/duplicates block id/);
  });
});
