let killed = false;

function isKilled() {
  return killed;
}

function kill() {
  killed = true;
  console.log('🛑 Bot killed via !killbot');
}

function revive() {
  killed = false;
  console.log('✅ Bot revived via !revivebot');
}

module.exports = { isKilled, kill, revive };
