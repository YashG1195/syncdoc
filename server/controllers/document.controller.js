import { asyncHandler } from '../middleware/errorHandler.js';
import { Document } from '../models/Document.js';
import { astToYjs, createEmptyYDoc, encodeYDoc, yjsToAst } from '../utils/ast.js';
import { astToMarkdown } from '../utils/astToMarkdown.js';
import { astToPdf, buildPdfHtml } from '../utils/astToPdf.js';
import { markdownToAst } from '../utils/markdownToAst.js';

function canAccess(doc, userId) {
  const id = userId.toString();
  if (doc.owner.toString() === id) return true;
  return doc.collaborators.some((c) => c.toString() === id);
}

function parsePositiveInteger(value, fallback, field, max = Number.MAX_SAFE_INTEGER) {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(value)) {
    const error = new Error(`${field} must be a positive integer`);
    error.status = 400;
    throw error;
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    const error = new Error(`${field} must be a positive integer`);
    error.status = 400;
    throw error;
  }
  return Math.min(parsed, max);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const listDocuments = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const page = parsePositiveInteger(req.query.page, 1, 'page');
  const limit = parsePositiveInteger(req.query.limit, 10, 'limit', 100);
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (search.length > 100) {
    return res.status(400).json({ error: 'search must be 100 characters or fewer' });
  }

  const filter = {
    $or: [{ owner: userId }, { collaborators: userId }],
  };
  if (search) filter.title = { $regex: escapeRegex(search), $options: 'i' };

  const skip = (page - 1) * limit;
  const [docs, total] = await Promise.all([
    Document.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .select('-yjsState'),
    Document.countDocuments(filter),
  ]);

  res.json({
    data: {
      documents: docs.map((d) => d.toJSON()),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    },
  });
});

export const createDocument = asyncHandler(async (req, res) => {
  const title = (req.body.title || 'Untitled').trim();
  const ydoc = createEmptyYDoc();
  const doc = await Document.create({
    title,
    owner: req.user._id,
    root: yjsToAst(ydoc),
    yjsState: encodeYDoc(ydoc),
  });
  ydoc.destroy();
  res.status(201).json({ data: { document: doc.toJSON() } });
});

export const importDocument = asyncHandler(async (req, res) => {
  const { markdown, title } = req.body ?? {};
  if (typeof markdown !== 'string' || !markdown.trim()) {
    return res.status(400).json({ error: 'markdown is required and must be a non-empty string' });
  }

  const root = markdownToAst(markdown);
  const firstHeading = root.children?.find((b) => b.type === 'heading' && b.content?.trim());
  const resolvedTitle = (typeof title === 'string' && title.trim())
    ? title.trim()
    : (firstHeading?.content.trim() || 'Imported Document');

  const ydoc = astToYjs(root);
  const yjsState = encodeYDoc(ydoc);
  ydoc.destroy();

  const doc = await Document.create({
    title: resolvedTitle,
    owner: req.user._id,
    root,
    yjsState,
  });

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

const EXPORT_FORMATS = new Set(['pdf', 'html', 'json', 'md']);

function sanitizeFilename(title) {
  const clean = String(title || 'document')
    .trim()
    .replace(/[^a-z0-9._-]+/gi, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'document';
}

export const exportDocument = asyncHandler(async (req, res) => {
  const format = typeof req.query.format === 'string' ? req.query.format.toLowerCase() : 'pdf';
  if (!EXPORT_FORMATS.has(format)) {
    return res.status(400).json({ error: 'format must be one of: pdf, html, json, md' });
  }

  const doc = await Document.findById(req.params.id).select('-yjsState');
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  if (!canAccess(doc, req.user._id)) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const filename = `${sanitizeFilename(doc.title)}.${format}`;
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  if (format === 'json') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.send(JSON.stringify(doc.root, null, 2));
  }

  if (format === 'md') {
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    return res.send(astToMarkdown(doc.root));
  }

  if (format === 'html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(buildPdfHtml(doc.root, { title: doc.title }));
  }

  const pdfBuffer = await astToPdf(doc.root, { title: doc.title });
  res.setHeader('Content-Type', 'application/pdf');
  return res.send(pdfBuffer);
});
