# NeoStream

Twitch stream automation and analytics platform for the **neogrit** channel.

## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- A registered Twitch Developer App (with `http://localhost:3000/callback` as redirect URI)

## First Time Setup (in order)

```sh
# 1. Copy and fill in your environment variables
cp .env.example .env

# 2. Create all database tables
node scripts/setupDb.js

# 3. Generate OAuth token for the bot account (neogri8_supr8)
npm run token:bot

# 4. Generate OAuth token for the main account (neogrit)
npm run token:main

# 5. Install dashboard dependencies
cd dashboard && npm install && cd ..

# 6. Start everything
node scripts/start.js
```

## Running Services Individually

```sh
npm run start:bot        # Twitch bot (reads chat, calls Helix API)
npm run start:api        # REST API on port 3500
npm run start:dashboard  # React dashboard on port 5173
```

## Port Diagnostics

If the API fails to start because port 3500 is in use:

```sh
# macOS / Linux
lsof -i :3500

# Windows
netstat -ano | findstr :3500
```

## Environment Variables

| Variable              | Description                                       |
|-----------------------|---------------------------------------------------|
| TWITCH_CLIENT_ID      | From Twitch Developer Console                     |
| TWITCH_CLIENT_SECRET  | From Twitch Developer Console                     |
| MAIN_OAUTH_TOKEN      | OAuth access token for neogrit (main account)     |
| MAIN_REFRESH_TOKEN    | OAuth refresh token for neogrit                   |
| MAIN_USERNAME         | Main streaming account username (neogrit)         |
| BOT_OAUTH_TOKEN       | OAuth access token for neogri8_supr8 (bot)        |
| BOT_REFRESH_TOKEN     | OAuth refresh token for neogri8_supr8             |
| BOT_USERNAME          | Bot account username (neogri8_supr8)              |
| ANTHROPIC_API_KEY     | From console.anthropic.com                        |
| CHANNEL               | Twitch channel to monitor (neogrit)               |
| FAVORITE_STREAMERS    | Comma-separated list of channels to visit         |
| DB_HOST               | PostgreSQL host (default: localhost)              |
| DB_PORT               | PostgreSQL port (default: 5432)                   |
| DB_NAME               | PostgreSQL database name (neostream)              |
| DB_USER               | PostgreSQL username                               |
| DB_PASSWORD           | PostgreSQL password                               |
| API_PORT              | Express API port (default: 3500)                  |

## Architecture

Two tmi.js clients are maintained with strict separation:

- **BOT client** (`neogri8_supr8`): reads chat, polls Helix API, joins/leaves channels for visits. Never posts to public chat.
- **MAIN client** (`neogrit`): posts messages only. Never makes API calls.

## Git Security

`.env` is gitignored. **Never commit it.** If accidentally committed, immediately revoke all tokens and API keys from:
- [Twitch Developer Console](https://dev.twitch.tv/console)
- [Anthropic Console](https://console.anthropic.com)
