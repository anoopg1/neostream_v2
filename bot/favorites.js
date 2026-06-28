require('dotenv').config();
const { generateVisitMessage } = require('../ai/claude');
const { getStreamInfo } = require('../api/twitch');
const watchdog = require('../safety/watchdog');
const { loadBlacklist, isBlacklisted } = require('../safety/blacklist');
const { checkCooldown, setCooldown } = require('../safety/cooldowns');
const pool = require('../db/pool');

const FAVORITES = (process.env.FAVORITE_STREAMERS || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function visitStreamer(channel, botClient, sessionId, sendMessage, blacklistSet) {
  try {
    if (isBlacklisted(channel, blacklistSet)) {
      console.log('[favorites] ' + channel + ' is blacklisted, skipping');
      return;
    }

    const { allowed } = await checkCooldown('channel_visit', channel);
    if (!allowed) {
      console.log('[favorites] ' + channel + ' is on cooldown, skipping');
      return;
    }

    const capCheck = await pool.query(
      `SELECT COUNT(*) FROM logs WHERE channel = $1 AND sent_at > NOW() - INTERVAL '2 hours'`,
      [channel]
    );
    const capCount = parseInt(capCheck.rows[0].count);
    if (capCount >= 6) {
      console.log('[favorites] 6 message cap reached for ' + channel);
      return;
    }

    const streamInfo = await getStreamInfo(channel);
    if (!streamInfo) {
      console.log('[favorites] ' + channel + ' is offline, skipping');
      return;
    }

    const msg = await generateVisitMessage(channel, streamInfo.title, streamInfo.game_name);
    if (!msg) {
      console.log('[favorites] AI returned null for visit message, skipping');
      return;
    }

    await botClient.join(channel);
    await sleep(Math.random() * 6000 + 2000);
    await sendMessage(channel, msg, 'visit', channel, sessionId);
    await sleep(2000);
    await botClient.part(channel);
    await setCooldown('channel_visit', channel, 20 * 60 * 1000);
  } catch (err) {
    console.error('[favorites] visitStreamer error for ' + channel + ':', err.message);
    try {
      await botClient.part(channel);
    } catch (partErr) {
      console.error('[favorites] Failed to part ' + channel + ':', partErr.message);
    }
  }
}

async function runVisitCycle(botClient, sessionId, sendMessage) {
  if (watchdog.isKilled()) return;
  const blacklistSet = await loadBlacklist();

  let chosen = null;

  for (const fav of FAVORITES) {
    const recentCheck = await pool.query(
      `SELECT COUNT(*) FROM logs WHERE channel = $1 AND sent_at > NOW() - INTERVAL '2 hours'`,
      [fav]
    );
    const count = parseInt(recentCheck.rows[0].count);
    if (count === 0) {
      chosen = fav;
      break;
    }
  }

  if (!chosen) {
    chosen = FAVORITES[Math.floor(Math.random() * FAVORITES.length)];
  }

  await visitStreamer(chosen, botClient, sessionId, sendMessage, blacklistSet);
}

function startFavoritesRotation(botClient, mainClient, sessionId, sendMessage) {
  if (FAVORITES.length === 0) {
    console.log('No favorite streamers configured, skipping rotation');
    return;
  }

  async function scheduleNextVisit() {
    const minMs = 30 * 60 * 1000;
    const maxMs = 4 * 60 * 60 * 1000;
    const delay = Math.random() * (maxMs - minMs) + minMs;

    setTimeout(async () => {
      await runVisitCycle(botClient, sessionId, sendMessage);
      await scheduleNextVisit();
    }, delay);
  }

  scheduleNextVisit();
}

module.exports = { startFavoritesRotation };
