'use strict';
// Codex 妆造 MCP server: switches Codex native chrome colours and manages the wallpaper layer.
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const { THEMES, THEME_ORDER } = require('../helper/themes.cjs');
const PLUGIN_DIR = path.resolve(__dirname, '..');
const HELPER_DIR = path.join(PLUGIN_DIR, 'helper');
const HOME = process.env.CODEX_THEME_HOME || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'CodexThemePlugin');
const STATE_FILE = path.join(HOME, 'state.json'), PID_FILE = path.join(HOME, 'helper.pid'), CUSTOM_DIR = path.join(HOME, 'wallpapers'), BACKUP_FILE = path.join(HOME, 'native-backup.json');
const CODEX_HOME = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
const CONFIG_FILE = path.join(CODEX_HOME, 'config.toml');
const ALLOWED = new Set(['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.gif', '.svg']);
for (const d of [HOME, CUSTOM_DIR]) { try { fs.mkdirSync(d, { recursive: true }); } catch {} }
const clamp = (v, lo, hi, fb) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb; };
function defaults() { return { enabled: true, theme: 'luoxiaohei', customActive: false, customWallpaper: '', opacity: THEMES.luoxiaohei.defaultOpacity, veil: THEMES.luoxiaohei.defaultVeil, motion: true, revision: 0 }; }
function normalize(raw) {
  const d = defaults(); raw = raw && typeof raw === 'object' ? raw : {}; const theme = THEMES[raw.theme] ? raw.theme : d.theme;
  const cf = typeof raw.customWallpaper === 'string' && raw.customWallpaper && path.basename(raw.customWallpaper) === raw.customWallpaper ? raw.customWallpaper : '';
  return { enabled: raw.enabled !== false, theme, customActive: !!raw.customActive && !!cf, customWallpaper: cf, opacity: clamp(raw.opacity, .06, .6, THEMES[theme].defaultOpacity), veil: clamp(raw.veil, 0, .82, THEMES[theme].defaultVeil), motion: raw.motion !== false, revision: Number(raw.revision) || 0 };
}
function readState() { try { return normalize(JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'))); } catch { return defaults(); } }
function writeState(s) { s.revision = (Number(s.revision) || 0) + 1; fs.writeFileSync(STATE_FILE + '.tmp', JSON.stringify(s, null, 2), 'utf8'); try { fs.renameSync(STATE_FILE + '.tmp', STATE_FILE); } catch { fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2), 'utf8'); } return s; }

// ---------- native Codex chrome theme (config.toml) ----------
function findSection(text, header) {
  const re = new RegExp('^\\[' + header.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\][^\\n]*\\r?\\n', 'm');
  const m = re.exec(text); if (!m) return null;
  const start = m.index, after = start + m[0].length; const rest = text.slice(after); const n = rest.search(/^\[/m);
  return { start, end: n < 0 ? text.length : after + n, block: text.slice(start, n < 0 ? text.length : after + n) };
}
function backupNativeOnce() {
  if (fs.existsSync(BACKUP_FILE)) return;
  try {
    const text = fs.readFileSync(CONFIG_FILE, 'utf8'); const sec = findSection(text, 'desktop.appearanceDarkChromeTheme');
    fs.writeFileSync(BACKUP_FILE, JSON.stringify({ createdAt: new Date().toISOString(), existed: !!sec, block: sec ? sec.block : '' }, null, 2), 'utf8');
    try { fs.copyFileSync(CONFIG_FILE, path.join(HOME, 'config-before-theme.toml')); } catch {}
  } catch (e) { /* config may not exist */ }
}
function nativeBlock(theme, eol) {
  const n = theme.native; return ['[desktop.appearanceDarkChromeTheme]', `accent = "${n.accent}"`, 'accentSource = "custom"', `contrast = ${n.contrast}`, `ink = "${n.ink}"`, `opaqueWindows = ${n.opaqueWindows}`, `surface = "${n.surface}"`, ''].join(eol) + eol;
}
function applyNative(themeId) {
  const theme = THEMES[themeId]; if (!theme) return;
  backupNativeOnce();
  let text = ''; try { text = fs.readFileSync(CONFIG_FILE, 'utf8'); } catch {}
  const eol = text.includes('\r\n') ? '\r\n' : '\n'; const block = nativeBlock(theme, eol); const sec = findSection(text, 'desktop.appearanceDarkChromeTheme');
  let next;
  if (sec) next = text.slice(0, sec.start) + block + text.slice(sec.end).replace(/^\r?\n/, '');
  else next = text + (text && !text.endsWith('\n') ? eol : '') + eol + block;
  fs.writeFileSync(CONFIG_FILE + '.theme.tmp', next, 'utf8'); try { fs.renameSync(CONFIG_FILE + '.theme.tmp', CONFIG_FILE); } catch { fs.writeFileSync(CONFIG_FILE, next, 'utf8'); }
}
function restoreNative() {
  if (!fs.existsSync(BACKUP_FILE)) return false;
  try {
    const b = JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf8')); let text = fs.readFileSync(CONFIG_FILE, 'utf8'); const sec = findSection(text, 'desktop.appearanceDarkChromeTheme');
    if (sec) { if (b.existed) text = text.slice(0, sec.start) + b.block + text.slice(sec.end); else text = text.slice(0, sec.start) + text.slice(sec.end).replace(/^\r?\n/, ''); }
    else if (b.existed) text = text + (text.endsWith('\n') ? '' : '\n') + '\n' + b.block;
    fs.writeFileSync(CONFIG_FILE + '.theme.tmp', text, 'utf8'); try { fs.renameSync(CONFIG_FILE + '.theme.tmp', CONFIG_FILE); } catch { fs.writeFileSync(CONFIG_FILE, text, 'utf8'); }
    return true;
  } catch { return false; }
}

// ---------- plugin-internal wallpaper helper ----------
function isRunning() { try { const pid = parseInt(fs.readFileSync(PID_FILE, 'utf8').trim(), 10); if (!pid) return false; process.kill(pid, 0); return true; } catch { return false; } }
function findElectron() {
  for (const c of [process.env.CODEX_THEME_ELECTRON, path.join(HOME, 'runtime', 'electron', 'electron.exe')].filter(Boolean)) { try { if (fs.existsSync(c)) return c; } catch {} }
  throw new Error('找不到 Electron 运行时。请在插件目录运行一次 scripts/install.ps1。');
}
function startHelper() {
  if (isRunning()) return true;
  const electron = findElectron(); const p = spawn(electron, [HELPER_DIR], { detached: true, stdio: 'ignore', windowsHide: false, env: { ...process.env, CODEX_THEME_HOME: HOME } }); p.unref(); return true;
}
function stopHelper() { try { const pid = parseInt(fs.readFileSync(PID_FILE, 'utf8').trim(), 10); if (pid) process.kill(pid); } catch {} try { fs.unlinkSync(PID_FILE); } catch {} }
function copyWallpaper(src) {
  let st; try { st = fs.statSync(src); } catch { throw new Error('找不到这张图片：' + src); }
  const ext = path.extname(src).toLowerCase(); if (!st.isFile() || !ALLOWED.has(ext)) throw new Error('仅支持 PNG、JPG、WebP、GIF、BMP、SVG 图片。'); if (st.size > 40 * 1024 * 1024) throw new Error('图片超过 40 MB。');
  const name = 'custom' + ext, dst = path.join(CUSTOM_DIR, name); if (path.resolve(src).toLowerCase() !== path.resolve(dst).toLowerCase()) { fs.copyFileSync(src, dst + '.tmp'); fs.renameSync(dst + '.tmp', dst); }
  for (const f of fs.readdirSync(CUSTOM_DIR)) if (f.startsWith('custom.') && f !== name) { try { fs.unlinkSync(path.join(CUSTOM_DIR, f)); } catch {} }
  return name;
}
function summary(s, extra) { return { ok: true, running: isRunning(), enabled: s.enabled, theme: s.theme, themeName: `${THEMES[s.theme].kicker} · ${THEMES[s.theme].name}`, customWallpaper: s.customActive ? (s.customWallpaper || 'custom') : null, opacity: s.opacity, veil: s.veil, motion: s.motion, themes: THEME_ORDER.map(id => ({ id, name: THEMES[id].name, kicker: THEMES[id].kicker })), ...(extra || {}) }; }

const tools = [
  { name: 'theme_status', description: '查看 Codex 当前外观主题、自定义壁纸和壁纸层状态。', inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'theme_apply', description: '给 Codex 换主题。luoxiaohei=《罗小黑战记》官方原画主题，gufeng=古风青岚，aurora=极光夜航，sunset=鎏金落日。', inputSchema: { type: 'object', properties: { theme: { type: 'string', enum: THEME_ORDER } }, required: ['theme'], additionalProperties: false } },
  { name: 'theme_set_wallpaper', description: '把本机图片设为 Codex 壁纸；也可传 theme 改回内置主题壁纸，并可同时调整强度 opacity 与暗部遮罩 veil。', inputSchema: { type: 'object', properties: { path: { type: 'string', description: '本机图片绝对路径' }, theme: { type: 'string', enum: THEME_ORDER }, opacity: { type: 'number' }, veil: { type: 'number' } }, additionalProperties: false } },
  { name: 'theme_adjust', description: '调整壁纸强度、暗部遮罩或飘叶/微尘动效。', inputSchema: { type: 'object', properties: { opacity: { type: 'number', description: '0.06-0.60' }, veil: { type: 'number', description: '0-0.82' }, motion: { type: 'boolean' } }, additionalProperties: false } },
  { name: 'theme_toggle', description: '打开或关闭整套主题外观（关闭时恢复 Codex 原生主题色并收起壁纸）。', inputSchema: { type: 'object', properties: { enabled: { type: 'boolean' } }, additionalProperties: false } },
  { name: 'theme_restore_native', description: '恢复成使用本插件之前的 Codex 原生主题色，并关闭壁纸。', inputSchema: { type: 'object', properties: {}, additionalProperties: false } }
];
function callTool(name, args) {
  args = args && typeof args === 'object' ? args : {};
  let s = readState();
  if (name === 'theme_status') return summary(s, { nativeThemeOn: s.enabled, configFile: CONFIG_FILE });
  if (name === 'theme_restore_native') { restoreNative(); s.enabled = false; writeState(s); stopHelper(); return summary(s, { message: '已恢复 Codex 原生主题色，壁纸已收起。' }); }
  if (name === 'theme_toggle') { const on = typeof args.enabled === 'boolean' ? args.enabled : !s.enabled; s.enabled = on; if (on) { applyNative(s.theme); } else { restoreNative(); } writeState(s); if (on) startHelper(); else stopHelper(); return summary(s, { message: on ? '外观已打开。' : '外观已关闭，原生主题色已恢复。' }); }
  if (name === 'theme_apply') {
    const id = args.theme; if (!THEMES[id]) throw new Error('未知主题：' + id);
    s.theme = id; s.enabled = true; s.customActive = false; s.opacity = THEMES[id].defaultOpacity; s.veil = THEMES[id].defaultVeil;
    if (args.opacity !== undefined) s.opacity = clamp(args.opacity, .06, .6, s.opacity); if (args.veil !== undefined) s.veil = clamp(args.veil, 0, .82, s.veil);
    applyNative(id); writeState(s); startHelper(); return summary(s, { message: `已换成 ${THEMES[id].kicker} · ${THEMES[id].name}。` });
  }
  if (name === 'theme_set_wallpaper') {
    if (args.theme) { const id = args.theme; if (!THEMES[id]) throw new Error('未知主题：' + id); s.theme = id; s.customActive = false; s.opacity = THEMES[id].defaultOpacity; s.veil = THEMES[id].defaultVeil; applyNative(id); }
    if (args.path) { s.customWallpaper = copyWallpaper(args.path); s.customActive = true; }
    else if (!args.theme && !args.opacity && !args.veil && s.customWallpaper) { s.customActive = true; }
    else if (!args.theme) { throw new Error('请提供图片 path，或提供要改用的 theme。'); }
    s.enabled = true; if (args.opacity !== undefined) s.opacity = clamp(args.opacity, .06, .6, s.opacity); if (args.veil !== undefined) s.veil = clamp(args.veil, 0, .82, s.veil);
    writeState(s); startHelper(); return summary(s, { message: args.path ? '壁纸已换好。' : '已改用主题壁纸。' });
  }
  if (name === 'theme_adjust') {
    if (args.opacity !== undefined) s.opacity = clamp(args.opacity, .06, .6, s.opacity); if (args.veil !== undefined) s.veil = clamp(args.veil, 0, .82, s.veil); if (typeof args.motion === 'boolean') s.motion = args.motion;
    if (s.enabled) writeState(s), startHelper(); return summary(s, { message: '外观参数已调整。' });
  }
  throw new Error('未知工具：' + name);
}

function send(o) { process.stdout.write(JSON.stringify(o) + '\n'); }
function handle(msg) {
  if (!msg || msg.jsonrpc !== '2.0') return; const id = msg.id, method = msg.method;
  try {
    if (method === 'initialize') { const s = readState(); if (s.enabled) { try { applyNative(s.theme); } catch {} try { startHelper(); } catch {} } send({ jsonrpc: '2.0', id, result: { protocolVersion: (msg.params && msg.params.protocolVersion) || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'codex-theme', version: '0.1.0' } } }); return; }
    if (method === 'notifications/initialized' || method === 'notifications/cancelled') return;
    if (method === 'ping') { if (id !== undefined) send({ jsonrpc: '2.0', id, result: {} }); return; }
    if (method === 'tools/list') { send({ jsonrpc: '2.0', id, result: { tools } }); return; }
    if (method === 'tools/call') { const p = msg.params || {}, out = callTool(p.name, p.arguments || {}); send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }], structuredContent: out, isError: false } }); return; }
    if (method === 'resources/list') { send({ jsonrpc: '2.0', id, result: { resources: [] } }); return; }
    if (method === 'prompts/list') { send({ jsonrpc: '2.0', id, result: { prompts: [] } }); return; }
    if (id !== undefined) send({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found: ' + method } });
  } catch (e) { if (method === 'tools/call') send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: String(e && e.message || e) }], isError: true } }); else if (id !== undefined) send({ jsonrpc: '2.0', id, error: { code: -32603, message: String(e && e.message || e) } }); }
}
let buf = ''; process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { buf += chunk; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line) continue; try { handle(JSON.parse(line)); } catch {} } });
process.stdin.on('end', () => process.exit(0));
