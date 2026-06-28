const { getChatters } = require('../api/twitch');
const pool = require('../db/pool');
const watchdog = require('../safety/watchdog');

function startChatterPolling(sessionId, broadcasterId, moderatorId) {
  setInterval(async () => {
    try {
      if (watchdog.isKilled()) return;

      const chatters = await getChatters(broadcasterId, moderatorId);
      if (!chatters || chatters.length === 0) return;

      for (const chatter of chatters) {
        const viewerId = chatter.user_id;
        const username = chatter.user_login;

        await pool.query(
          `INSERT INTO viewers (twitch_id, username, last_seen)
           VALUES ($1, $2, NOW())
           ON CONFLICT (twitch_id) DO UPDATE SET username = $2, last_seen = NOW()`,
          [viewerId, username]
        );

        await pool.query(
          'INSERT INTO session_chatters (session_id, viewer_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [sessionId, viewerId]
        );

        const viewerResult = await pool.query(
          'SELECT first_seen FROM viewers WHERE twitch_id = $1',
          [viewerId]
        );

        if (viewerResult.rows.length > 0) {
          const firstSeen = new Date(viewerResult.rows[0].first_seen);
          const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
          const isNew = Date.now() - firstSeen.getTime() < thirtyDaysMs;

          if (isNew) {
            const msgCheck = await pool.query(
              'SELECT message_count FROM session_chatters WHERE viewer_id = $1 AND session_id = $2',
              [viewerId, sessionId]
            );
            const msgCount = msgCheck.rows[0] ? msgCheck.rows[0].message_count : 0;
            if (msgCount === 0) {
              await pool.query(
                'UPDATE viewers SET flagged = true WHERE twitch_id = $1',
                [viewerId]
              );
            }
          }
        }

        const prevSessionId = sessionId - 1;
        if (prevSessionId > 0) {
          const prevSession = await pool.query(
            'SELECT 1 FROM session_chatters WHERE viewer_id = $1 AND session_id = $2',
            [viewerId, prevSessionId]
          );

          if (prevSession.rows.length > 0) {
            await pool.query(
              'UPDATE viewers SET stream_streak = stream_streak + 1 WHERE twitch_id = $1',
              [viewerId]
            );
          } else {
            await pool.query(
              'UPDATE viewers SET stream_streak = 1 WHERE twitch_id = $1',
              [viewerId]
            );
          }
        }
      }
    } catch (err) {
      console.error('chatterPolling error:', err.message);
    }
  }, 5 * 60 * 1000);
}

module.exports = { startChatterPolling };
