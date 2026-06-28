const WINDOW_MS = 30000;
const MAX_MESSAGES = 20;

let messageTimestamps = [];

function isAllowed() {
  const now = Date.now();
  messageTimestamps = messageTimestamps.filter(ts => now - ts < WINDOW_MS);

  if (messageTimestamps.length < MAX_MESSAGES) {
    messageTimestamps.push(now);
    return { allowed: true };
  }

  const waitMs = WINDOW_MS - (now - messageTimestamps[0]);
  return { allowed: false, waitMs };
}

module.exports = { isAllowed };
