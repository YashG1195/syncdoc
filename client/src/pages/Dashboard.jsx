import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../services/api.js';

export function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [docs, setDocs] = useState([]);
  const [error, setError] = useState('');

  async function load() {
    const data = await api.get('/documents');
    setDocs(data.documents);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function createDoc() {
    setError('');
    try {
      const data = await api.post('/documents', { title: 'Untitled' });
      navigate(`/documents/${data.document.id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(id) {
    await api.delete(`/documents/${id}`);
    await load();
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
          <button type="button" className="ghost" onClick={logout}>
            Log out
          </button>
        </div>
      </header>
      <div className="dash-bar">
        <button type="button" onClick={createDoc}>
          New document
        </button>
        {error ? <p className="error">{error}</p> : null}
      </div>
      <ul className="doc-list">
        {docs.map((d) => (
          <li key={d.id}>
            <Link to={`/documents/${d.id}`}>
              <strong>{d.title}</strong>
              <span>{new Date(d.updatedAt).toLocaleString()}</span>
            </Link>
            <button type="button" className="ghost" onClick={() => remove(d.id)}>
              Delete
            </button>
          </li>
        ))}
        {docs.length === 0 ? <li className="empty">No documents yet.</li> : null}
      </ul>
    </main>
  );
}
