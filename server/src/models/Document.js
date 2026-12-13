import mongoose from 'mongoose';

const astBlockSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      enum: ['paragraph', 'heading', 'codeBlock', 'list'],
      required: true,
    },
    content: { type: String, default: '' },
    level: Number,
    language: String,
    ordered: Boolean,
  },
  { _id: false },
);

const documentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, default: 'Untitled' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    collaborators: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    ast: { type: [astBlockSchema], default: [] },
    yjsState: { type: Buffer, default: null },
  },
  { timestamps: true },
);

documentSchema.methods.toJSON = function toJSON() {
  return {
    id: this._id.toString(),
    title: this.title,
    owner: this.owner,
    collaborators: this.collaborators,
    ast: this.ast,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Document = mongoose.model('Document', documentSchema);
