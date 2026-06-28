require('dotenv').config();

const REQUIRED_VARS = [
  'TWITCH_CLIENT_ID',
  'TWITCH_CLIENT_SECRET',
  'MAIN_OAUTH_TOKEN',
  'MAIN_REFRESH_TOKEN',
  'MAIN_USERNAME',
  'BOT_OAUTH_TOKEN',
  'BOT_REFRESH_TOKEN',
  'BOT_USERNAME',
  'ANTHROPIC_API_KEY',
  'CHANNEL',
  'FAVORITE_STREAMERS',
  'DB_HOST',
  'DB_PORT',
  'DB_NAME',
  'DB_USER',
  'DB_PASSWORD',
  'API_PORT'
];

function checkEnv() {
  const missing = REQUIRED_VARS.filter(v => !process.env[v]);
  if (missing.length > 0) {
    console.error(
      '❌ Missing required environment variables:\n' +
      missing.join('\n') +
      '\n\nCopy .env.example to .env and fill in the missing values.'
    );
    process.exit(1);
  }
}

module.exports = { checkEnv };

if (require.main === module) checkEnv();
