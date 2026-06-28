require('dotenv').config();
const tmi = require('tmi.js');
const pool = require('../db/pool');
const { checkEnv } = require('../scripts/checkEnv');
const { initTokens, getToken } = require('../config/tokenManager');
const { loadBlacklist } = require('../safety/blacklist');
const watchdog = require('../safety/watchdog');
const rateLimiter = require('../safety/rateLimiter');
const { checkCooldown, setCooldown } = require('../safety/cooldowns');
const { generateWelcome, generateReply, generateShoutout } = require('../ai/claude');
const { getUserInfo, getLastGame } = require('../api/twitch');
const { startChatterPolling } = require('./pollers');
const { startFavoritesRotation } = require('./favorites');
const { updateViewerPoints, POINTS_CHAT_MESSAGE } = require('./ranking');

const IGNORED_BOTS = [
  'streamelements', 'nightbot', 'mee6', 'fossabot',
  'wizebot', 'commanderroot', 'streamlabs'
];

let sessionId = null;
let NEOGRIT_CHANNEL_ID = null;
let botClient = null;
let mainClient = null;

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function sendMessage(channel, message, type, recipient, sid) {
  try {
    if (watchdog.isKilled()) return;

    const { allowed, waitMs } = rateLimiter.isAllowed();
    if (!allowed) {
      await sleep(waitMs);
      if (watchdog.isKilled()) return;
    }

    const typingDelay = Math.ceil(message.length / 2.75) * 1000;
    await sleep(typingDelay);

    await mainClient.say(channel, message);

    await pool.query(
      'INSERT INTO logs (type, recipient, channel, message, session_id) VALUES ($1, $2, $3, $4, $5)',
      [type, recipient, channel, message, sid]
    );
  } catch (err) {
    console.error('sendMessage error:', err.message);
  }
}

async function handleShoutout(channel, rawMessage, tags, sid) {
  const parts = rawMessage.trim().split(/\s+/);
  if (parts.length < 2) return;
  const target = parts[1].replace(/^@/, '');

  const userInfo = await getUserInfo(target);
  if (!userInfo) return;

  const lastGame = await getLastGame(userInfo.id);

  const { allowed } = await checkCooldown('shoutout', target);
  if (!allowed) return;

  const msg = await generateShoutout(target, lastGame);
  if (!msg) return;

  await sendMessage(channel, msg, 'shoutout', target, sid);
  await setCooldown('shoutout', target, 25 * 60 * 1000);
}

async function start() {
  console.log('[1/9] Checking environment variables...');
  checkEnv();

  console.log('[2/9] Connecting to PostgreSQL...');
  await pool.query('SELECT 1');

  console.log('[3/9] Loading blacklist...');
  const blacklistSet = await loadBlacklist();

  console.log('[4/9] Initializing OAuth tokens...');
  await initTokens();

  console.log('[5/9] Starting session in database...');
  const sessionResult = await pool.query(
    'INSERT INTO sessions DEFAULT VALUES RETURNING id'
  );
  sessionId = sessionResult.rows[0].id;

  const botToken = await getToken('bot');
  const mainToken = await getToken('main');

  console.log('[6/9] Connecting bot client...');
  botClient = new tmi.Client({
    identity: {
      username: process.env.BOT_USERNAME,
      password: 'oauth:' + botToken.access_token
    },
    channels: [process.env.CHANNEL],
    options: { requestMembershipEvents: true, debug: false }
  });
  await botClient.connect();

  console.log('[7/9] Connecting main client...');
  mainClient = new tmi.Client({
    identity: {
      username: process.env.MAIN_USERNAME,
      password: 'oauth:' + mainToken.access_token
    },
    channels: [process.env.CHANNEL],
    options: { debug: false }
  });
  await mainClient.connect();

  const neogritInfo = await getUserInfo(process.env.CHANNEL);
  if (!neogritInfo) {
    console.error('❌ Could not fetch neogrit channel info from Twitch. Exiting.');
    process.exit(1);
  }
  NEOGRIT_CHANNEL_ID = neogritInfo.id;

  console.log('[8/9] Starting chatter polling...');
  startChatterPolling(sessionId, NEOGRIT_CHANNEL_ID, NEOGRIT_CHANNEL_ID);

  console.log('[9/9] Starting favorites rotation...');
  startFavoritesRotation(botClient, mainClient, sessionId, sendMessage);

  console.log('✅ NeoStream is live.');

  botClient.on('message', async (channel, tags, message, self) => {
    try {
      const sourceRoomId = tags['source-room-id'] || tags['room-id'];
      if (sourceRoomId !== NEOGRIT_CHANNEL_ID) return;

      const username = (tags['display-name'] || tags.username || '').toLowerCase();

      if (IGNORED_BOTS.includes(username)) return;
      if (self || username === process.env.BOT_USERNAME.toLowerCase()) return;
      if (watchdog.isKilled()) return;

      if (message === '!killbot' && tags.mod) {
        watchdog.kill();
        return;
      }
      if (message === '!revivebot' && tags.mod) {
        watchdog.revive();
        return;
      }

      if (message.startsWith('!so ') && tags.mod) {
        await handleShoutout(channel, message, tags, sessionId);
        return;
      }

      const viewerId = tags['user-id'];

      const chatterCheck = await pool.query(
        'SELECT 1 FROM session_chatters WHERE session_id = $1 AND viewer_id = $2',
        [sessionId, viewerId]
      );

      if (chatterCheck.rows.length === 0) {
        await pool.query(
          `INSERT INTO viewers (twitch_id, username) VALUES ($1, $2)
           ON CONFLICT (twitch_id) DO UPDATE SET username = $2, last_seen = NOW()`,
          [viewerId, username]
        );
        await pool.query(
          'INSERT INTO session_chatters (session_id, viewer_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [sessionId, viewerId]
        );

        const isFirstEver = await pool.query(
          'SELECT first_seen FROM viewers WHERE twitch_id = $1',
          [viewerId]
        );
        const firstSeen = isFirstEver.rows[0] ? new Date(isFirstEver.rows[0].first_seen) : new Date();
        const isNewToStream = Date.now() - firstSeen.getTime() < 60000;

        const welcomeMsg = await generateWelcome(username, isNewToStream);
        if (welcomeMsg) {
          await sendMessage(channel, welcomeMsg, 'welcome', username, sessionId);
        }
      }

      await pool.query(
        'UPDATE session_chatters SET message_count = message_count + 1 WHERE session_id = $1 AND viewer_id = $2',
        [sessionId, viewerId]
      );
      await pool.query(
        'UPDATE sessions SET total_messages = total_messages + 1 WHERE id = $1',
        [sessionId]
      );

      await updateViewerPoints(viewerId, POINTS_CHAT_MESSAGE);

      const { allowed } = await checkCooldown('chat_reply', username);
      if (allowed) {
        const prevLog = await pool.query(
          `SELECT message, type FROM logs
           WHERE recipient = $1 AND sent_at > NOW() - INTERVAL '3 minutes'
           ORDER BY sent_at DESC LIMIT 2`,
          [username]
        );

        let prevMessage = null;
        let prevReply = null;
        if (prevLog.rows.length >= 2) {
          prevMessage = prevLog.rows[1].message;
          prevReply = prevLog.rows[0].message;
        }

        const reply = await generateReply(username, message, prevMessage, prevReply);
        if (reply) {
          await sendMessage(channel, reply, 'reply', username, sessionId);
          await setCooldown('chat_reply', username, 20 * 60 * 1000);
        }
      }
    } catch (err) {
      console.error('onMessage error:', err.message);
    }
  });
}

async function shutdown() {
  console.log('Shutting down NeoStream...');
  try {
    if (sessionId) {
      await pool.query('UPDATE sessions SET ended_at = NOW() WHERE id = $1', [sessionId]);
    }
    if (botClient) await botClient.disconnect();
    if (mainClient) await mainClient.disconnect();
    await pool.end();
    console.log('✅ Shutdown complete');
  } catch (err) {
    console.error('Shutdown error:', err.message);
  }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

start().catch(err => {
  console.error('Fatal startup error:', err.message);
  process.exit(1);
});
