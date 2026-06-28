import { useEffect, useState } from 'react';

function formatTime(isoString) {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleTimeString();
}

export default function Dashboard() {
  const [session, setSession] = useState(null);
  const [stats, setStats] = useState(null);
  const [logs, setLogs] = useState([]);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);

  async function fetchData() {
    try {
      const [sessionRes, statsRes, logsRes, healthRes] = await Promise.all([
        fetch('/api/session/current'),
        fetch('/api/stats'),
        fetch('/api/logs?limit=10'),
        fetch('/health')
      ]);
      setSession(await sessionRes.json());
      setStats(await statsRes.json());
      setLogs(await logsRes.json());
      setHealth(await healthRes.json());
    } catch (err) {
      console.error('Dashboard fetch error:', err.message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleBot() {
    if (!health) return;
    const action = health.botKilled ? 'revive' : 'kill';
    try {
      const res = await fetch('/api/kill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });
      const data = await res.json();
      setHealth(prev => ({ ...prev, botKilled: data.killed }));
    } catch (err) {
      console.error('toggleBot error:', err.message);
    }
  }

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return <p className="text-gray-400">Loading...</p>;
  }

  const isKilled = health?.botKilled ?? false;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Dashboard</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gray-900 rounded-lg p-4 border border-gray-800">
          <p className="text-gray-400 text-sm">Bot Status</p>
          <div className="flex items-center gap-2 mt-1">
            <span className={`w-3 h-3 rounded-full ${isKilled ? 'bg-red-500' : 'bg-green-500'}`} />
            <span className="font-semibold text-white">{isKilled ? 'Killed' : 'Live'}</span>
          </div>
        </div>

        <div className="bg-gray-900 rounded-lg p-4 border border-gray-800">
          <p className="text-gray-400 text-sm">Live Viewers</p>
          <p className="text-2xl font-bold text-white mt-1">
            {session?.live_viewer_count ?? '—'}
          </p>
        </div>

        <div className="bg-gray-900 rounded-lg p-4 border border-gray-800">
          <p className="text-gray-400 text-sm">Messages Today</p>
          <p className="text-2xl font-bold text-white mt-1">
            {stats?.totalMessages ?? '—'}
          </p>
        </div>

        <div className="bg-gray-900 rounded-lg p-4 border border-gray-800">
          <p className="text-gray-400 text-sm">Total Sessions</p>
          <p className="text-2xl font-bold text-white mt-1">
            {stats?.totalSessions ?? '—'}
          </p>
        </div>
      </div>

      <button
        onClick={toggleBot}
        className={`px-4 py-2 rounded font-semibold text-sm transition-colors ${
          isKilled
            ? 'bg-green-600 hover:bg-green-700 text-white'
            : 'bg-red-600 hover:bg-red-700 text-white'
        }`}
      >
        {isKilled ? 'Revive Bot' : 'Kill Bot'}
      </button>

      <div className="bg-gray-900 rounded-lg border border-gray-800">
        <div className="px-4 py-3 border-b border-gray-800">
          <h2 className="font-semibold text-white">Recent Events</h2>
        </div>
        {logs.length === 0 ? (
          <p className="px-4 py-3 text-gray-500 text-sm">No events yet.</p>
        ) : (
          <ul className="divide-y divide-gray-800">
            {logs.map((log) => (
              <li key={log.id} className="px-4 py-3 flex items-start gap-3">
                <span className="text-xs bg-gray-800 text-purple-300 px-2 py-0.5 rounded uppercase font-mono mt-0.5">
                  {log.type}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-200 truncate">{log.message}</p>
                  {log.recipient && (
                    <p className="text-xs text-gray-500">{log.recipient}</p>
                  )}
                </div>
                <span className="text-xs text-gray-600 whitespace-nowrap">
                  {formatTime(log.sent_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
