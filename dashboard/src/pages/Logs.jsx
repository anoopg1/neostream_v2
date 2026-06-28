import { useEffect, useState, useRef } from 'react';

const LOG_TYPES = ['All', 'welcome', 'reply', 'shoutout', 'visit', 'event'];

function truncate(str, max) {
  if (!str) return '—';
  return str.length > max ? str.slice(0, max) + '...' : str;
}

function formatTime(isoString) {
  if (!isoString) return '—';
  return new Date(isoString).toLocaleString();
}

export default function Logs() {
  const [logs, setLogs] = useState([]);
  const [typeFilter, setTypeFilter] = useState('All');
  const [usernameFilter, setUsernameFilter] = useState('');
  const [limit, setLimit] = useState(50);
  const [loading, setLoading] = useState(true);
  const debounceRef = useRef(null);

  async function fetchLogs(type, username, currentLimit) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (type && type !== 'All') params.set('type', type);
      if (username) params.set('username', username);
      params.set('limit', currentLimit);

      const res = await fetch('/api/logs?' + params.toString());
      const data = await res.json();
      setLogs(data);
    } catch (err) {
      console.error('Logs fetch error:', err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchLogs(typeFilter, usernameFilter, limit);
  }, [typeFilter, limit]);

  function handleUsernameChange(value) {
    setUsernameFilter(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchLogs(typeFilter, value, limit);
    }, 300);
  }

  function loadMore() {
    const newLimit = limit + 50;
    setLimit(newLimit);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-white">Message Logs</h1>

      <div className="flex flex-wrap gap-3">
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded px-3 py-2 focus:outline-none focus:ring-1 focus:ring-purple-500"
        >
          {LOG_TYPES.map(t => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>

        <input
          type="text"
          placeholder="Filter by username..."
          value={usernameFilter}
          onChange={(e) => handleUsernameChange(e.target.value)}
          className="bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded px-3 py-2 focus:outline-none focus:ring-1 focus:ring-purple-500 w-56"
        />
      </div>

      <div className="bg-gray-900 rounded-lg border border-gray-800 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800 text-gray-400 text-left">
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Recipient</th>
              <th className="px-4 py-3">Channel</th>
              <th className="px-4 py-3">Message</th>
              <th className="px-4 py-3 whitespace-nowrap">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gray-500">
                  Loading...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gray-500">
                  No logs found.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="hover:bg-gray-800 transition-colors">
                  <td className="px-4 py-3">
                    <span className="text-xs bg-gray-800 text-purple-300 px-2 py-0.5 rounded uppercase font-mono">
                      {log.type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-300">{log.recipient ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-400">{log.channel ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-200">{truncate(log.message, 60)}</td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap text-xs">
                    {formatTime(log.sent_at)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {logs.length === limit && (
        <button
          onClick={loadMore}
          className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm rounded transition-colors"
        >
          Load more
        </button>
      )}
    </div>
  );
}
