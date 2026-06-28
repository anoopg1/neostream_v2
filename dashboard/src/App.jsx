import { Routes, Route } from 'react-router-dom';
import Nav from './components/Nav.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Rankings from './pages/Rankings.jsx';
import Logs from './pages/Logs.jsx';

export default function App() {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <Nav />
      <main className="container mx-auto px-4 py-6">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/rankings" element={<Rankings />} />
          <Route path="/logs" element={<Logs />} />
        </Routes>
      </main>
    </div>
  );
}
