const pool = require('../db/pool');

const RANKS = [
  { name: 'Lurker',  min: 0    },
  { name: 'Chatter', min: 100  },
  { name: 'Regular', min: 500  },
  { name: 'Veteran', min: 1500 },
  { name: 'Legend',  min: 5000 }
];

const POINTS_CHAT_MESSAGE       = 10;
const POINTS_SESSION_ATTENDANCE = 5;
const POINTS_SUB                = 50;
const POINTS_CHEER_PER_100_BITS = 1;

function calculateRank(points) {
  let rank = RANKS[0];
  for (const tier of RANKS) {
    if (points >= tier.min) {
      rank = tier;
    }
  }
  return rank.name;
}

async function updateViewerPoints(viewerId, pointsDelta) {
  try {
    const result = await pool.query(
      `UPDATE viewers SET points = points + $1, last_seen = NOW()
       WHERE twitch_id = $2
       RETURNING points`,
      [pointsDelta, viewerId]
    );

    if (result.rows.length === 0) return;

    const updatedPoints = result.rows[0].points;
    const newRank = calculateRank(updatedPoints);

    await pool.query(
      `UPDATE viewers SET rank = $1 WHERE twitch_id = $2 AND rank != $1`,
      [newRank, viewerId]
    );
  } catch (err) {
    console.error('updateViewerPoints error:', err.message);
  }
}

module.exports = {
  updateViewerPoints,
  calculateRank,
  POINTS_CHAT_MESSAGE,
  POINTS_SESSION_ATTENDANCE,
  POINTS_SUB,
  POINTS_CHEER_PER_100_BITS
};
