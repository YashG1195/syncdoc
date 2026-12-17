import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../services/api.js';

const PAGE_SIZE = 8;

export function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [docs, setDocs] = useState([]);
  const [pageInfo, setPageInfo] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [renameId, setRenameId] = useState(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [savingRename, setSavingRename] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError('');
      api.get('/documents', { params: { page, limit: PAGE_SIZE, search } })
        .then((data) => {
          if (!active) return;
          setDocs(data.documents);
          setPageInfo(data.pagination);
        })
        .catch((err) => {
          if (active) setError(err.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [page, search, reloadKey]);

  async function createDoc() {
    setCreating(true);
    setError('');
    try {
      const data = await api.post('/documents', { title: 'Untitled' });
      navigate(`/documents/${data.document.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  function beginRename(doc) {
    setRenameId(doc.id);
    setRenameTitle(doc.title);
    setDeleteId(null);
    setError('');
  }

  async function saveRename(event) {
    event.preventDefault();
    if (!renameTitle.trim()) {
      setError('Document title can’t be empty.');
      return;
    }
    setSavingRename(true);
    setError('');
    try {
      await api.patch(`/documents/${renameId}`, { title: renameTitle.trim() });
      setRenameId(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingRename(false);
    }
  }

  async function removeDocument(id) {
    setDeleting(true);
    setError('');
    try {
      await api.delete(`/documents/${id}`);
      setDeleteId(null);
      if (docs.length === 1 && page > 1) setPage((current) => current - 1);
      else setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="dash">
      <header className="dash-head">
        <div>
          <p className="eyebrow">SyncDoc</p>
          <h1>Documents</h1>
        </div>
        <div className="dash-user">
          <span>{user?.name}</span>
          <button type="button" className="ghost" onClick={logout}>Log out</button>
        </div>
      </header>

      <section className="dash-toolbar" aria-label="Document controls">
        <label className="document-search">
          <span className="sr-only">Search documents by title</span>
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search by title…"
          />
        </label>
        <button type="button" onClick={createDoc} disabled={creating}>
          {creating ? 'Creating…' : 'New Document'}
        </button>
      </section>

      {error ? (
        <div className="dashboard-error" role="alert">
          <p className="error">{error}</p>
          <button type="button" className="ghost" onClick={() => setReloadKey((key) => key + 1)}>Retry</button>
        </div>
      ) : null}

      {loading ? (
        <p className="dashboard-state" role="status">Loading documents…</p>
      ) : docs.length ? (
        <>
          <ul className="document-grid">
            {docs.map((doc) => {
              const isOwner = doc.owner?.toString() === user?.id?.toString();
              return (
                <li className="document-card" key={doc.id}>
                <Link className="document-card-link" to={`/documents/${doc.id}`}>
                  <span className="document-card-icon" aria-hidden="true">▤</span>
                  <strong>{doc.title}</strong>
                  <span className="document-updated">Updated {new Date(doc.updatedAt).toLocaleString()}</span>
                </Link>
                {isOwner && renameId === doc.id ? (
                  <form className="rename-form" onSubmit={saveRename}>
                    <label className="sr-only" htmlFor={`rename-${doc.id}`}>New title</label>
                    <input
                      id={`rename-${doc.id}`}
                      autoFocus
                      value={renameTitle}
                      onChange={(event) => setRenameTitle(event.target.value)}
                      maxLength={120}
                    />
                    <button type="submit" disabled={savingRename}>{savingRename ? 'Saving…' : 'Save'}</button>
                    <button type="button" className="ghost" onClick={() => setRenameId(null)}>Cancel</button>
                  </form>
                ) : isOwner ? (
                  <div className="document-actions">
                    <button type="button" className="ghost" onClick={() => beginRename(doc)}>Rename</button>
                    {deleteId === doc.id ? (
                      <>
                        <span className="delete-confirm-label">Delete this document?</span>
                        <button type="button" className="danger-button" disabled={deleting} onClick={() => removeDocument(doc.id)}>
                          {deleting ? 'Deleting…' : 'Confirm'}
                        </button>
                        <button type="button" className="ghost" onClick={() => setDeleteId(null)}>Cancel</button>
                      </>
                    ) : (
                      <button type="button" className="ghost" onClick={() => { setDeleteId(doc.id); setRenameId(null); }}>Delete</button>
                    )}
                  </div>
                ) : null}
                </li>
              );
            })}
          </ul>
          <nav className="pagination" aria-label="Document pages">
            <span>{pageInfo.total} {pageInfo.total === 1 ? 'document' : 'documents'}</span>
            <div>
              <button type="button" className="ghost" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
              <span>Page {pageInfo.page} of {Math.max(pageInfo.totalPages, 1)}</span>
              <button type="button" className="ghost" disabled={pageInfo.page >= pageInfo.totalPages} onClick={() => setPage((current) => current + 1)}>Next</button>
            </div>
          </nav>
        </>
      ) : (
        <section className="dashboard-empty">
          <span className="empty-icon" aria-hidden="true">▤</span>
          <h2>{search ? 'No matching documents' : 'No documents yet'}</h2>
          <p>{search ? 'Try another title or clear your search.' : 'Create a document to start writing.'}</p>
          {!search ? <button type="button" onClick={createDoc} disabled={creating}>New Document</button> : null}
        </section>
      )}
    </main>
  );
}
