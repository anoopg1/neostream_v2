const pool = require('../db/pool');

async function loadBlacklist() {
  try {
    const result = await pool.query('SELECT channel_name FROM blacklist');
    return new Set(result.rows.map(r => r.channel_name.toLowerCase()));
  } catch (err) {
    console.error('loadBlacklist error:', err.message);
    return new Set();
  }
}

function isBlacklisted(channel, blacklistSet) {
  return blacklistSet.has(channel.toLowerCase());
}

async function addToBlacklist(channel, reason) {
  await pool.query(
    'INSERT INTO blacklist (channel_name, reason) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [channel, reason]
  );
}

module.exports = { loadBlacklist, isBlacklisted, addToBlacklist };
