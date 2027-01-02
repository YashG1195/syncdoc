import { Router } from 'express';
import {
  createDocument,
  deleteDocument,
  exportDocument,
  getDocument,
  importDocument,
  listDocuments,
  updateDocument,
} from '../controllers/document.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', listDocuments);
router.post('/', createDocument);
router.post('/import', importDocument);
router.get('/:id/export', exportDocument);
router.get('/:id', getDocument);
router.patch('/:id', updateDocument);
router.delete('/:id', deleteDocument);

export default router;
