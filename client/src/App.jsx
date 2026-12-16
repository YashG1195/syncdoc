import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { Dashboard } from './pages/Dashboard.jsx';
import { Editor } from './pages/Editor.jsx';
import { Login } from './pages/Login.jsx';
import { Register } from './pages/Register.jsx';
import { SampleAst } from './pages/SampleAst.jsx';

function Private({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <p className="boot">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/sample-ast" element={<SampleAst />} />
      <Route path="/" element={<Navigate to="/documents" replace />} />
      <Route
        path="/documents"
        element={
          <Private>
            <Dashboard />
          </Private>
        }
      />
      <Route
        path="/documents/:id"
        element={
          <Private>
            <Editor />
          </Private>
        }
      />
    </Routes>
  );
}
