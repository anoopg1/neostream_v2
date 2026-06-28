require('dotenv').config();
const axios = require('axios');

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-sonnet-4-6';
const MAX_TOKENS = 150;
const ANTHROPIC_HEADERS = {
  'x-api-key': process.env.ANTHROPIC_API_KEY,
  'anthropic-version': '2023-06-01',
  'content-type': 'application/json'
};

async function callClaude(systemPrompt, userContent) {
  try {
    const response = await axios.post(
      ANTHROPIC_URL,
      {
        model: MODEL,
        max_tokens: MAX_TOKENS,
        system: systemPrompt,
        messages: [{ role: 'user', content: userContent }]
      },
      { headers: ANTHROPIC_HEADERS }
    );

    if (
      !response.data ||
      !response.data.content ||
      response.data.content.length === 0
    ) {
      console.warn('Unexpected Anthropic response shape');
      return null;
    }

    await new Promise(r => setTimeout(r, 500));
    return response.data.content[0].text.trim();
  } catch (err) {
    console.error('Anthropic API error:', err.message);
    return null;
  }
}

async function generateWelcome(username, isFirstEver) {
  const system =
    'You are a friendly Twitch bot for the neogrit channel (ETS2 gaming). ' +
    'Write a short, casual, genuine welcome message. Max 2 sentences. No hashtags. No emojis unless natural.';
  const user = isFirstEver
    ? 'Welcome ' + username + ' to neogrit for the very first time!'
    : 'Welcome ' + username + ' back to the stream today!';
  return await callClaude(system, user);
}

async function generateReply(username, message, prevMessage, prevReply) {
  let context = '';
  if (prevMessage !== null && prevReply !== null) {
    context =
      'Previous context (within last 3 minutes): User said: ' +
      prevMessage +
      '. Bot replied: ' +
      prevReply +
      '. ';
  }
  const system =
    'You are a casual Twitch chat bot for neogrit, an ETS2 streamer. ' +
    'Reply naturally to chat messages. Keep it short — 1-2 sentences max. ' +
    'Match the energy of the message. No hashtags.';
  const user = context + username + ' says: ' + message;
  return await callClaude(system, user);
}

async function generateShoutout(username, lastGame) {
  const gameText = lastGame ? 'They were last playing ' + lastGame + '.' : '';
  const system =
    'You are a Twitch bot giving a genuine streamer shoutout. Keep it hype but natural. 1-2 sentences.';
  const user = 'Give a shoutout to ' + username + '. ' + gameText;
  return await callClaude(system, user);
}

async function generateVisitMessage(channel, streamTitle, gameCategory) {
  const system =
    "You are visiting another Twitch streamer's channel as a friendly viewer. " +
    'Write a genuine, casual opening message. 1 sentence. Sound like a real viewer, not a bot.';
  const user =
    'You are watching ' +
    channel +
    ' who is streaming "' +
    streamTitle +
    '" in the category ' +
    gameCategory +
    '. Say something genuine.';
  return await callClaude(system, user);
}

async function generateEventThankYou(type, username, extra) {
  let context = '';
  if (type === 'sub') {
    context = username + ' just subscribed' + (extra.tier ? ' at Tier ' + extra.tier : '') + '!';
  } else if (type === 'follow') {
    context = username + ' just followed the channel!';
  } else if (type === 'cheer') {
    context = username + ' just cheered ' + extra.bits + ' bits!';
  }
  const system =
    'You are a Twitch bot thanking a viewer. Keep it warm and genuine. 1-2 sentences max.';
  const user = context;
  return await callClaude(system, user);
}

module.exports = {
  generateWelcome,
  generateReply,
  generateShoutout,
  generateVisitMessage,
  generateEventThankYou
};
