import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

export default function Nav() {
  const [botKilled, setBotKilled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    async function checkHealth() {
      try {
        const res = await fetch('/health');
        const data = await res.json();
        setBotKilled(data.botKilled);
      } catch {
        // API unreachable — treat as unknown
      }
    }

    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  const linkClass = (path) =>
    'px-3 py-2 rounded text-sm font-medium transition-colors ' +
    (location.pathname === path
      ? 'bg-purple-700 text-white'
      : 'text-gray-400 hover:text-white hover:bg-gray-800');

  return (
    <nav className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center justify-between">
      <div className="flex items-center gap-6">
        <span className="text-purple-400 font-bold text-lg tracking-wide">
          NeoStream
          <span className="text-gray-500 text-sm font-normal ml-1">/ neogrit</span>
        </span>
        <div className="flex gap-2">
          <Link to="/" className={linkClass('/')}>Dashboard</Link>
          <Link to="/rankings" className={linkClass('/rankings')}>Rankings</Link>
          <Link to="/logs" className={linkClass('/logs')}>Logs</Link>
        </div>
      </div>
      {botKilled && (
        <span className="bg-red-600 text-white text-xs font-bold px-2 py-1 rounded uppercase tracking-wider">
          BOT KILLED
        </span>
      )}
    </nav>
  );
}
