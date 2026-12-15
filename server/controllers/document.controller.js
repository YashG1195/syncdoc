import { asyncHandler } from '../middleware/errorHandler.js';
import { Document } from '../models/Document.js';
import { createEmptyYDoc, encodeYDoc, yDocToAst } from '../utils/ast.js';
import { createBlockId } from '../utils/ids.js';

function canAccess(doc, userId) {
  const id = userId.toString();
  if (doc.owner.toString() === id) return true;
  return doc.collaborators.some((c) => c.toString() === id);
}

export const listDocuments = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const docs = await Document.find({
    $or: [{ owner: userId }, { collaborators: userId }],
  })
    .sort({ updatedAt: -1 })
    .select('-yjsState');

  res.json({ data: { documents: docs.map((d) => d.toJSON()) } });
});

export const createDocument = asyncHandler(async (req, res) => {
  const title = (req.body.title || 'Untitled').trim();
  const ydoc = createEmptyYDoc();
  const doc = await Document.create({
    title,
    owner: req.user._id,
    root: {
      id: createBlockId(),
      type: 'list',
      content: '',
      attrs: { ordered: false, documentRoot: true },
      children: yDocToAst(ydoc).map(({ level, language, ordered, ...block }) => ({
        ...block,
        attrs: { ...(level === undefined ? {} : { level }), ...(language === undefined ? {} : { language }), ...(ordered === undefined ? {} : { ordered }) },
        children: [],
      })),
    },
    yjsState: encodeYDoc(ydoc),
  });
  ydoc.destroy();
  res.status(201).json({ data: { document: doc.toJSON() } });
});

export const getDocument = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id).select('-yjsState');
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  if (!canAccess(doc, req.user._id)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  res.json({ data: { document: doc.toJSON() } });
});

export const updateDocument = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  if (doc.owner.toString() !== req.user._id.toString()) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  if (typeof req.body.title === 'string') {
    doc.title = req.body.title.trim() || doc.title;
  }
  await doc.save();
  res.json({ data: { document: doc.toJSON() } });
});

export const deleteDocument = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  if (doc.owner.toString() !== req.user._id.toString()) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  await doc.deleteOne();
  res.json({ data: { ok: true } });
});
