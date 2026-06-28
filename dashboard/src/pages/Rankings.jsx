import { useEffect, useState } from 'react';

const RANK_BADGES = {
  Lurker:  '🟤',
  Chatter: '🟢',
  Regular: '🔵',
  Veteran: '🟣',
  Legend:  '🟡'
};

export default function Rankings() {
  const [viewers, setViewers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchViewers() {
      try {
        const res = await fetch('/api/viewers');
        const data = await res.json();
        setViewers(data);
      } catch (err) {
        console.error('Rankings fetch error:', err.message);
      } finally {
        setLoading(false);
      }
    }
    fetchViewers();
  }, []);

  if (loading) return <p className="text-gray-400">Loading...</p>;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-white">Viewer Rankings</h1>

      <div className="bg-gray-900 rounded-lg border border-gray-800 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800 text-gray-400 text-left">
              <th className="px-4 py-3 w-10">#</th>
              <th className="px-4 py-3 w-10">Badge</th>
              <th className="px-4 py-3">Username</th>
              <th className="px-4 py-3">Points</th>
              <th className="px-4 py-3">Streak</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Sub Tier</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800">
            {viewers.map((viewer, index) => (
              <tr key={viewer.twitch_id} className="hover:bg-gray-800 transition-colors">
                <td className="px-4 py-3 text-gray-500">{index + 1}</td>
                <td className="px-4 py-3 text-lg">
                  {RANK_BADGES[viewer.rank] ?? '🟤'}
                </td>
                <td className="px-4 py-3 text-white font-medium">
                  {viewer.username}
                  {viewer.flagged && (
                    <span className="ml-2 text-xs bg-yellow-800 text-yellow-300 px-1.5 py-0.5 rounded">
                      flagged
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-purple-300 font-mono">
                  {viewer.points.toLocaleString()}
                </td>
                <td className="px-4 py-3 text-gray-300">
                  {viewer.stream_streak}x
                </td>
                <td className="px-4 py-3">
                  {viewer.broadcaster_type === 'partner' && (
                    <span className="bg-purple-700 text-white text-xs px-2 py-0.5 rounded">
                      Partner
                    </span>
                  )}
                  {viewer.broadcaster_type === 'affiliate' && (
                    <span className="bg-indigo-700 text-white text-xs px-2 py-0.5 rounded">
                      Affiliate
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-400">
                  {viewer.sub_tier ?? '—'}
                </td>
              </tr>
            ))}
            {viewers.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-gray-500">
                  No viewers yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
