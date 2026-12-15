/**
 * @typedef {'paragraph' | 'heading' | 'codeBlock' | 'list'} BlockType
 *
 * @typedef {Object} Block
 * @property {string} id UUID stable across edits
 * @property {BlockType} type
 * @property {string} content Plain text for this block
 * @property {Record<string, unknown>} attrs Block-specific options (for example level, language, ordered)
 * @property {Block[]} children Nested blocks; list blocks commonly contain list-item blocks
 *
 * @typedef {Object} AstDocument
 * @property {Block} root
 */

/** @type {BlockType[]} */
export const BLOCK_TYPES = ['paragraph', 'heading', 'codeBlock', 'list'];
