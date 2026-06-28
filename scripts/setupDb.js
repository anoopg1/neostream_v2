require('dotenv').config();
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

const TABLE_NAMES = [
  'sessions',
  'viewers',
  'session_chatters',
  'cooldowns',
  'blacklist',
  'logs',
  'session_stats',
  'oauth_tokens'
];

async function setupDb() {
  const schemaPath = path.join(__dirname, '..', 'db', 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');

  const client = new Client({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT) || 5432,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD
  });

  try {
    await client.connect();
    await client.query(sql);
    TABLE_NAMES.forEach(name => console.log('✅ Table ready: ' + name));
  } catch (err) {
    console.error('❌ Database setup failed:', err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

if (require.main === module) setupDb();

module.exports = { setupDb };
