import mongoose from 'mongoose';

export const BLOCK_TYPES = ['paragraph', 'heading', 'codeBlock', 'list'];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Declare the schema first, then add children. This makes the array refer to
// the same schema recursively, without creating Mongoose's default _id fields.
const blockSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
    validate: { validator: (value) => UUID_PATTERN.test(value), message: 'Block id must be a UUID' },
  },
  type: { type: String, enum: BLOCK_TYPES, required: true },
  content: { type: String, default: '' },
  attrs: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
}, { _id: false, id: false });
blockSchema.add({ children: { type: [blockSchema], default: [] } });

const CONTAINER_TYPES = new Set(['list']);
const MAX_AST_DEPTH = 6;

/** Validate block structure and relationships before a document is saved. */
export function validateAstTree(root) {
  const seenIds = new Set();

  function visit(block, path, depth, parent) {
    if (!block || typeof block !== 'object' || Array.isArray(block)) {
      throw new Error(`${path} must be a block object`);
    }
    if (depth > MAX_AST_DEPTH) {
      throw new Error(`${path} exceeds the maximum AST depth of ${MAX_AST_DEPTH}`);
    }
    if (typeof block.id !== 'string' || !block.id.trim()) {
      throw new Error(`${path}.id is required`);
    }
    if (!UUID_PATTERN.test(block.id)) {
      throw new Error(`${path}.id must be a UUID`);
    }
    if (seenIds.has(block.id)) {
      throw new Error(`${path}.id duplicates block id "${block.id}"`);
    }
    seenIds.add(block.id);

    if (!BLOCK_TYPES.includes(block.type)) {
      throw new Error(`${path}.type "${block.type}" is invalid; expected one of: ${BLOCK_TYPES.join(', ')}`);
    }
    const children = block.children ?? [];
    if (!Array.isArray(children)) {
      throw new Error(`${path}.children must be an array`);
    }
    const hasChildren = children.length > 0;
    const isRoot = parent === null;
    const isDocumentRoot = isRoot && block.type === 'list' && block.attrs?.documentRoot === true;
    const isListItem = block.type === 'paragraph' && block.attrs?.listItem === true;

    if (hasChildren && !CONTAINER_TYPES.has(block.type) && !isListItem) {
      throw new Error(`${path} (${block.type}) cannot have children; only lists and list-item paragraphs are containers`);
    }

    if (parent?.type === 'list' && parent.attrs?.documentRoot !== true) {
      const validListChild = (block.type === 'paragraph' && isListItem) || block.type === 'list';
      if (!validListChild) {
        throw new Error(`${path} must be a list item paragraph or nested list under ${parent.id}`);
      }
    } else if (parent?.type === 'paragraph' && parent.attrs?.listItem === true) {
      if (block.type !== 'list') {
        throw new Error(`${path} must be a nested list under list item ${parent.id}`);
      }
    } else if (parent && !isDocumentRoot && parent.type !== 'list') {
      throw new Error(`${path} cannot be nested under ${parent.type} block ${parent.id}`);
    }

    children.forEach((child, index) => visit(child, `${path}.children[${index}]`, depth + 1, block));
  }

  visit(root, 'root', 1, null);
  return true;
}

const documentSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, default: 'Untitled' },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  collaborators: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  version: { type: Number, required: true, default: 1, min: 1 },
  yjsState: { type: Buffer, default: null },
  root: { type: blockSchema, required: true },
}, { timestamps: true });

documentSchema.pre('save', function validateRootAst() {
  validateAstTree(this.root);
});

documentSchema.methods.toJSON = function toJSON() {
  return {
    id: this._id.toString(),
    title: this.title,
    owner: this.owner,
    collaborators: this.collaborators,
    version: this.version,
    root: this.root,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Document = mongoose.model('Document', documentSchema);
