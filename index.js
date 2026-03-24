/**
 * Mineflayer Bot — Web Viewer + Terminal Controller
 * ──────────────────────────────────────────────────
 * Features:
 *   • Prismarine 3D web viewer  → http://localhost:3007
 *   • Live chat log in terminal
 *   • WASD movement, jump (Space), sneak (Shift) via terminal
 *   • Run any /command from terminal
 *   • Help menu with `help`
 */

const mineflayer      = require('mineflayer');
const { mineflayer: mineflayerViewer } = require('prismarine-viewer');
const readline        = require('readline');
const chalk           = require('chalk');

// ─── CONFIG ──────────────────────────────────────────────────────────────────
const CONFIG = {
  host:       process.env.MC_HOST      || 'play.insanesmp.xyz',
  port:       parseInt(process.env.MC_PORT    || '25565'),
  username:   process.env.MC_USERNAME  || 'zzz294',
  version:    process.env.MC_VERSION   || false,   // false = auto-detect
  viewerPort: parseInt(process.env.VIEWER_PORT || '3007'),
};

// ─── TERMINAL SETUP ───────────────────────────────────────────────────────────
const rl = readline.createInterface({
  input:  process.stdin,
  output: process.stdout,
  prompt: chalk.cyan('bot> '),
});

function log(tag, color, msg) {
  // Move to a clean line above the prompt
  process.stdout.write('\r\x1b[K');         // clear current line
  console.log(chalk[color](`[${tag}]`) + ' ' + msg);
  rl.prompt(true);
}

const info  = (msg) => log('INFO',  'blueBright',  msg);
const warn  = (msg) => log('WARN',  'yellow',      msg);
const error = (msg) => log('ERROR', 'red',         msg);
const chat  = (username, msg) => log('CHAT', 'greenBright', chalk.bold(username) + ': ' + msg);
const sys   = (msg) => log('SYS',   'magentaBright', msg);

// ─── BOT CREATION ─────────────────────────────────────────────────────────────
info(`Connecting to ${CONFIG.host}:${CONFIG.port} as ${chalk.bold(CONFIG.username)} …`);

const bot = mineflayer.createBot({
  host:     CONFIG.host,
  port:     CONFIG.port,
  username: CONFIG.username,
  version:  CONFIG.version || undefined,
});

// ─── MOVEMENT STATE ───────────────────────────────────────────────────────────
const keys = { w: false, a: false, s: false, d: false };

function applyMovement() {
  bot.setControlState('forward',  keys.w);
  bot.setControlState('back',     keys.s);
  bot.setControlState('left',     keys.a);
  bot.setControlState('right',    keys.d);
}

function stopAll() {
  ['forward','back','left','right','jump','sneak','sprint'].forEach(k =>
    bot.setControlState(k, false)
  );
  Object.keys(keys).forEach(k => keys[k] = false);
}

// ─── BOT EVENTS ───────────────────────────────────────────────────────────────
bot.once('spawn', () => {
  sys('Bot spawned in world!');

  // ── Start web viewer ──────────────────────────────────────────────────────
  mineflayerViewer(bot, {
    port:       CONFIG.viewerPort,
    firstPerson: false,   // third-person orbital camera
  });
  sys(`Web viewer → ${chalk.underline.cyanBright('http://localhost:' + CONFIG.viewerPort)}`);

  // ── Print help on spawn ───────────────────────────────────────────────────
  printHelp();
  rl.prompt();
});

bot.on('chat', (username, message) => {
  if (username === bot.username) return;   // skip own messages
  chat(username, message);
});

bot.on('message', (jsonMsg) => {
  const text = jsonMsg.toString();
  // Filter out blank lines and pure chat (already handled above)
  if (text.trim()) {
    // Show server messages that aren't player chat (system msgs, death, etc.)
    sys(chalk.gray(text));
  }
});

bot.on('error',        (err) => error(err.message));
bot.on('end',          ()    => { warn('Disconnected from server.'); process.exit(0); });
bot.on('kicked',       (r)   => warn('Kicked: ' + r));
bot.on('health',       ()    => {
  // Show health/food changes
  info(`❤  ${bot.health.toFixed(1)}  🍖 ${bot.food.toFixed(1)}`);
});

// ─── TERMINAL COMMANDS ────────────────────────────────────────────────────────
function printHelp() {
  const h = chalk.yellowBright;
  const d = chalk.white;
  console.log('');
  console.log(h('  ╔══════════════════════════════════════════╗'));
  console.log(h('  ║       Mineflayer Terminal Controls       ║'));
  console.log(h('  ╚══════════════════════════════════════════╝'));
  console.log(`  ${h('Movement (hold = press once, release = type again)')}`);
  console.log(`  ${h('w')}          ${d('Move forward')}`);
  console.log(`  ${h('s')}          ${d('Move backward')}`);
  console.log(`  ${h('a')}          ${d('Strafe left')}`);
  console.log(`  ${h('d')}          ${d('Strafe right')}`);
  console.log(`  ${h('space')}      ${d('Jump (hold to keep jumping)')}`);
  console.log(`  ${h('shift')}      ${d('Sneak (toggle)')}`);
  console.log(`  ${h('sprint')}     ${d('Toggle sprint')}`);
  console.log(`  ${h('stop')}       ${d('Stop all movement')}`);
  console.log('');
  console.log(`  ${h('Chat & Commands')}`);
  console.log(`  ${h('say <msg>')}  ${d('Send a chat message')}`);
  console.log(`  ${h('/<cmd>')}     ${d('Run a Minecraft command  e.g. /gamemode creative')}`);
  console.log('');
  console.log(`  ${h('Info')}`);
  console.log(`  ${h('pos')}        ${d('Print bot position')}`);
  console.log(`  ${h('health')}     ${d('Print health & food')}`);
  console.log(`  ${h('players')}    ${d('List online players')}`);
  console.log(`  ${h('look <yaw> <pitch>')} ${d('Rotate view')}`);
  console.log(`  ${h('quit')}       ${d('Disconnect and exit')}`);
  console.log(`  ${h('help')}       ${d('Show this menu')}`);
  console.log('');
}

rl.on('line', (raw) => {
  const line = raw.trim();
  if (!line) { rl.prompt(); return; }

  const lower = line.toLowerCase();
  const parts = line.split(/\s+/);
  const cmd   = parts[0].toLowerCase();

  // ── Movement toggles ──────────────────────────────────────────────────────
  if (['w','a','s','d'].includes(cmd)) {
    keys[cmd] = !keys[cmd];
    applyMovement();
    info(`${cmd.toUpperCase()} → ${keys[cmd] ? chalk.green('ON') : chalk.red('OFF')}`);
    rl.prompt(); return;
  }

  if (cmd === 'space' || cmd === 'jump') {
    const state = bot.controlState.jump;
    bot.setControlState('jump', !state);
    info(`Jump → ${!state ? chalk.green('ON') : chalk.red('OFF')}`);
    rl.prompt(); return;
  }

  if (cmd === 'shift' || cmd === 'sneak') {
    const state = bot.controlState.sneak;
    bot.setControlState('sneak', !state);
    info(`Sneak → ${!state ? chalk.green('ON') : chalk.red('OFF')}`);
    rl.prompt(); return;
  }

  if (cmd === 'sprint') {
    const state = bot.controlState.sprint;
    bot.setControlState('sprint', !state);
    info(`Sprint → ${!state ? chalk.green('ON') : chalk.red('OFF')}`);
    rl.prompt(); return;
  }

  if (cmd === 'stop') {
    stopAll();
    info('All movement stopped.');
    rl.prompt(); return;
  }

  // ── Chat ──────────────────────────────────────────────────────────────────
  if (cmd === 'say') {
    const msg = parts.slice(1).join(' ');
    if (!msg) { warn('Usage: say <message>'); rl.prompt(); return; }
    bot.chat(msg);
    chat(bot.username, msg);
    rl.prompt(); return;
  }

  // ── Minecraft /commands ───────────────────────────────────────────────────
  if (line.startsWith('/')) {
    bot.chat(line);
    info(chalk.gray('Sent: ' + line));
    rl.prompt(); return;
  }

  // ── Info commands ─────────────────────────────────────────────────────────
  if (cmd === 'pos') {
    const p = bot.entity.position;
    info(`Position: x=${p.x.toFixed(2)}  y=${p.y.toFixed(2)}  z=${p.z.toFixed(2)}`);
    rl.prompt(); return;
  }

  if (cmd === 'health') {
    info(`Health: ${chalk.red(bot.health.toFixed(1))}  Food: ${chalk.yellow(bot.food.toFixed(1))}`);
    rl.prompt(); return;
  }

  if (cmd === 'players') {
    const names = Object.keys(bot.players);
    info(`Online (${names.length}): ` + names.join(', '));
    rl.prompt(); return;
  }

  if (cmd === 'look') {
    const yaw   = parseFloat(parts[1]);
    const pitch = parseFloat(parts[2] ?? '0');
    if (isNaN(yaw)) { warn('Usage: look <yaw> [pitch]'); rl.prompt(); return; }
    bot.look(yaw * (Math.PI / 180), pitch * (Math.PI / 180), true);
    info(`Looking yaw=${yaw}° pitch=${pitch}°`);
    rl.prompt(); return;
  }

  if (cmd === 'help') {
    printHelp();
    rl.prompt(); return;
  }

  if (cmd === 'quit' || cmd === 'exit') {
    warn('Disconnecting…');
    bot.quit();
    process.exit(0);
  }

  warn(`Unknown command: "${line}"  —  type ${chalk.yellowBright('help')} for a list`);
  rl.prompt();
});

rl.on('close', () => {
  warn('Terminal closed. Disconnecting.');
  bot.quit();
  process.exit(0);
});

// ─── GRACEFUL EXIT ────────────────────────────────────────────────────────────
process.on('SIGINT', () => {
  warn('SIGINT — disconnecting.');
  try { bot.quit(); } catch (_) {}
  process.exit(0);
});