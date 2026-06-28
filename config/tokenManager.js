require('dotenv').config();
const axios = require('axios');
const pool = require('../db/pool');

async function storeToken(type, username, accessToken, refreshToken, expiresInSeconds) {
  const expiresAt = new Date(Date.now() + expiresInSeconds * 1000);
  await pool.query(
    `INSERT INTO oauth_tokens (account_type, username, access_token, refresh_token, expires_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (account_type) DO UPDATE SET
       username = $2,
       access_token = $3,
       refresh_token = $4,
       expires_at = $5`,
    [type, username, accessToken, refreshToken, expiresAt]
  );
  console.log('✅ Token stored: ' + type + ' (' + username + ')');
}

async function getToken(type) {
  const result = await pool.query(
    'SELECT * FROM oauth_tokens WHERE account_type = $1',
    [type]
  );
  if (result.rows.length === 0) {
    throw new Error(
      'No token found for account: ' + type + '. Run: npm run token:' + type
    );
  }
  return result.rows[0];
}

async function refreshTokenIfNeeded(type) {
  const tokenRow = await getToken(type);
  const expiresAt = new Date(tokenRow.expires_at).getTime();
  const thirtyMinutes = 30 * 60 * 1000;

  if (expiresAt - Date.now() < thirtyMinutes) {
    try {
      const response = await axios.post('https://id.twitch.tv/oauth2/token', null, {
        params: {
          client_id: process.env.TWITCH_CLIENT_ID,
          client_secret: process.env.TWITCH_CLIENT_SECRET,
          refresh_token: tokenRow.refresh_token,
          grant_type: 'refresh_token'
        }
      });
      const { access_token, refresh_token, expires_in } = response.data;
      await storeToken(type, tokenRow.username, access_token, refresh_token, expires_in);
      console.log('🔄 Token refreshed: ' + type);
      return await getToken(type);
    } catch (err) {
      console.error('❌ Token refresh failed for ' + type + ':', err.message);
      throw err;
    }
  }

  return tokenRow;
}

async function initTokens() {
  const countResult = await pool.query('SELECT COUNT(*) FROM oauth_tokens');
  const count = parseInt(countResult.rows[0].count);

  if (count > 0) {
    console.log('✅ Tokens already in database, skipping init');
    return;
  }

  const {
    MAIN_OAUTH_TOKEN,
    MAIN_REFRESH_TOKEN,
    BOT_OAUTH_TOKEN,
    BOT_REFRESH_TOKEN
  } = process.env;

  if (!MAIN_OAUTH_TOKEN || !MAIN_REFRESH_TOKEN || !BOT_OAUTH_TOKEN || !BOT_REFRESH_TOKEN) {
    throw new Error(
      'Cannot init tokens: missing OAuth env vars. Run: npm run token:bot and npm run token:main'
    );
  }

  await storeToken('main', process.env.MAIN_USERNAME, MAIN_OAUTH_TOKEN, MAIN_REFRESH_TOKEN, 14400);
  await storeToken('bot', process.env.BOT_USERNAME, BOT_OAUTH_TOKEN, BOT_REFRESH_TOKEN, 14400);
  console.log('✅ Tokens initialized from environment');
}

module.exports = { storeToken, getToken, refreshTokenIfNeeded, initTokens };
