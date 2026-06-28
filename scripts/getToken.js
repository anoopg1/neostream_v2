require('dotenv').config();
const http = require('http');
const axios = require('axios');
const { URL } = require('url');
const path = require('path');
const { storeToken } = require('../config/tokenManager');

const accountType = process.argv[2];

if (accountType !== 'bot' && accountType !== 'main') {
  console.error('Usage: node scripts/getToken.js <bot|main>');
  console.error('  bot  — generate token for neogri8_supr8 (bot account)');
  console.error('  main — generate token for neogrit (main account)');
  process.exit(1);
}

const PORT = 3000;
const REDIRECT_URI = 'http://localhost:' + PORT + '/callback';
const SCOPES = 'chat:read chat:edit channel:moderate moderator:read:chatters';

const authUrl =
  'https://id.twitch.tv/oauth2/authorize' +
  '?client_id=' + encodeURIComponent(process.env.TWITCH_CLIENT_ID) +
  '&redirect_uri=' + encodeURIComponent(REDIRECT_URI) +
  '&response_type=code' +
  '&scope=' + encodeURIComponent(SCOPES);

console.log('🔐 Generating token for account: ' + accountType);
console.log('👉 Open this URL in your browser:');
console.log(authUrl);
console.log('⏳ Waiting for Twitch to redirect to localhost:' + PORT + '...');

const server = http.createServer(async (req, res) => {
  if (!req.url.startsWith('/callback')) return;

  const parsedUrl = new URL('http://localhost' + req.url);
  const code = parsedUrl.searchParams.get('code');
  const errorParam = parsedUrl.searchParams.get('error');

  if (errorParam || !code) {
    res.writeHead(400, { 'Content-Type': 'text/html' });
    res.end('<h2>❌ Auth failed: ' + (errorParam || 'no code returned') + '</h2>');
    console.error('❌ Auth failed:', errorParam || 'no code in callback');
    server.close();
    process.exit(1);
    return;
  }

  try {
    const tokenRes = await axios.post('https://id.twitch.tv/oauth2/token', null, {
      params: {
        client_id: process.env.TWITCH_CLIENT_ID,
        client_secret: process.env.TWITCH_CLIENT_SECRET,
        code,
        grant_type: 'authorization_code',
        redirect_uri: REDIRECT_URI
      }
    });

    const { access_token, refresh_token, expires_in } = tokenRes.data;

    const userRes = await axios.get('https://api.twitch.tv/helix/users', {
      headers: {
        'Authorization': 'Bearer ' + access_token,
        'Client-Id': process.env.TWITCH_CLIENT_ID
      }
    });

    const username = userRes.data.data[0].login;

    await storeToken(accountType, username, access_token, refresh_token, expires_in);

    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end('<h2>✅ Token stored for ' + accountType + '. You can close this tab.</h2>');
    console.log('✅ Token stored for ' + accountType + ' (' + username + ')');

    server.close();
    process.exit(0);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/html' });
    res.end('<h2>❌ Token exchange failed: ' + err.message + '</h2>');
    console.error('❌ Token exchange failed:', err.message);
    server.close();
    process.exit(1);
  }
});

server.listen(PORT);
