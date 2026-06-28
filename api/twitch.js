require('dotenv').config();
const axios = require('axios');
const { refreshTokenIfNeeded, getToken } = require('../config/tokenManager');

const BASE = 'https://api.twitch.tv/helix';

async function helixGet(endpoint, params, retried = false) {
  try {
    await refreshTokenIfNeeded('bot');
    const token = await getToken('bot');

    const headers = {
      'Authorization': 'Bearer ' + token.access_token,
      'Client-Id': process.env.TWITCH_CLIENT_ID
    };

    const response = await axios.get(BASE + endpoint, { params, headers });
    return response.data;
  } catch (err) {
    if (err.response) {
      const status = err.response.status;

      if (status === 401) {
        if (!retried) {
          await refreshTokenIfNeeded('bot');
          return helixGet(endpoint, params, true);
        }
        throw new Error('401 Unauthorized after token refresh for ' + endpoint);
      }

      if (status === 429) {
        const retryAfter = err.response.headers['retry-after'];
        const waitMs = retryAfter ? parseInt(retryAfter) * 1000 : 5000;
        await new Promise(r => setTimeout(r, waitMs));
        return helixGet(endpoint, params, retried);
      }

      if (status === 503) {
        console.warn('Twitch API unavailable (503)');
        return null;
      }
    }

    console.error('helixGet error [' + endpoint + ']:', err.message);
    return null;
  }
}

async function getUserInfo(username) {
  const data = await helixGet('/users', { login: username });
  if (!data || !data.data || data.data.length === 0) return null;
  return data.data[0];
}

async function getStreamInfo(username) {
  const data = await helixGet('/streams', { user_login: username });
  if (!data || !data.data || data.data.length === 0) return null;
  return data.data[0] || null;
}

async function getChatters(broadcasterId, moderatorId) {
  const data = await helixGet('/chat/chatters', {
    broadcaster_id: broadcasterId,
    moderator_id: moderatorId
  });
  if (!data || !data.data) return [];
  return data.data;
}

async function getLastGame(userId) {
  const data = await helixGet('/channels', { broadcaster_id: userId });
  if (!data || !data.data || data.data.length === 0) return null;
  return data.data[0].game_name || null;
}

module.exports = { getUserInfo, getStreamInfo, getChatters, getLastGame };
