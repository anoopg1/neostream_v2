const pool = require('../db/pool');

async function checkCooldown(type, target) {
  try {
    const result = await pool.query(
      'SELECT expires_at FROM cooldowns WHERE type = $1 AND target = $2',
      [type, target]
    );

    if (result.rows.length === 0) {
      return { allowed: true };
    }

    const expiresAt = new Date(result.rows[0].expires_at);
    if (expiresAt < new Date()) {
      return { allowed: true };
    }

    const remainingMs = expiresAt - Date.now();
    return { allowed: false, remainingMs };
  } catch (err) {
    console.error('checkCooldown error:', err.message);
    return { allowed: true };
  }
}

async function setCooldown(type, target, durationMs) {
  try {
    await pool.query(
      `INSERT INTO cooldowns (type, target, expires_at)
       VALUES ($1, $2, NOW() + ($3 || ' milliseconds')::interval)
       ON CONFLICT (target, type) DO UPDATE SET expires_at = EXCLUDED.expires_at`,
      [type, target, durationMs]
    );
  } catch (err) {
    console.error('setCooldown error:', err.message);
  }
}

module.exports = { checkCooldown, setCooldown };
