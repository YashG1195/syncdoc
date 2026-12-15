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

const documentSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, default: 'Untitled' },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  collaborators: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  version: { type: Number, required: true, default: 1, min: 1 },
  yjsState: { type: Buffer, default: null },
  root: { type: blockSchema, required: true },
}, { timestamps: true });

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
