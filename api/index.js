require('dotenv').config();
const express = require('express');
const cors = require('cors');
const net = require('net');
const pool = require('../db/pool');
const watchdog = require('../safety/watchdog');
const { addToBlacklist } = require('../safety/blacklist');

const app = express();
const API_PORT = parseInt(process.env.API_PORT) || 3500;

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    botKilled: watchdog.isKilled(),
    timestamp: new Date().toISOString()
  });
});

app.get('/api/session/current', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT s.*, COUNT(sc.viewer_id) AS live_viewer_count
       FROM sessions s
       LEFT JOIN session_chatters sc ON sc.session_id = s.id
       WHERE s.ended_at IS NULL
       GROUP BY s.id
       ORDER BY s.started_at DESC
       LIMIT 1`
    );
    res.json(result.rows[0] || null);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/viewers', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM viewers ORDER BY points DESC LIMIT 100'
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/logs', async (req, res) => {
  try {
    const params = [];
    let query = 'SELECT * FROM logs WHERE 1=1';

    if (req.query.type) {
      params.push(req.query.type);
      query += ' AND type = $' + params.length;
    }
    if (req.query.username) {
      params.push(req.query.username);
      query += ' AND recipient ILIKE $' + params.length;
    }

    const limit = parseInt(req.query.limit) || 50;
    params.push(limit);
    query += ' ORDER BY sent_at DESC LIMIT $' + params.length;

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/stats', async (req, res) => {
  try {
    const [sessionsResult, messagesResult, viewersResult] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM sessions'),
      pool.query('SELECT COALESCE(SUM(total_messages), 0) AS total FROM sessions'),
      pool.query('SELECT COUNT(DISTINCT twitch_id) FROM viewers')
    ]);

    res.json({
      totalSessions: parseInt(sessionsResult.rows[0].count),
      totalMessages: parseInt(messagesResult.rows[0].total),
      uniqueViewers: parseInt(viewersResult.rows[0].count)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/blacklist', async (req, res) => {
  try {
    const { channel, reason } = req.body;
    await addToBlacklist(channel, reason);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/kill', async (req, res) => {
  try {
    const { action } = req.body;
    if (action === 'kill') watchdog.kill();
    if (action === 'revive') watchdog.revive();
    res.json({ success: true, killed: watchdog.isKilled() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function startServer() {
  app.listen(API_PORT, () => {
    console.log('✅ NeoStream API running on port ' + API_PORT);
  });
}

const tester = net.createServer();

tester.once('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error('❌ Port ' + API_PORT + ' is already in use.');
    console.error('To find what is using it:');
    console.error('  macOS/Linux: lsof -i :' + API_PORT);
    console.error('  Windows:     netstat -ano | findstr :' + API_PORT);
    process.exit(1);
  }
});

tester.once('listening', () => {
  tester.close(() => startServer());
});

tester.listen(API_PORT);
