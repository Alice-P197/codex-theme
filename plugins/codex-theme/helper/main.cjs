'use strict';
// Codex 妆造 plugin-internal wallpaper layer. Started and stopped by the plugin MCP server; no standalone window or tray.
const { app, BrowserWindow, ipcMain, screen } = require('electron');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
const { THEMES, THEME_ORDER } = require('./themes.cjs');

const APP_DIR = __dirname, PLUGIN_DIR = path.resolve(APP_DIR, '..'), ASSETS_DIR = path.join(PLUGIN_DIR, 'assets'), WALLPAPER_DIR = path.join(ASSETS_DIR, 'wallpapers');
const HOME = process.env.CODEX_THEME_HOME || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'CodexThemePlugin');
const SETTINGS_FILE = path.join(HOME, 'state.json'), LOG_FILE = path.join(HOME, 'helper.log'), PID_FILE = path.join(HOME, 'helper.pid'), CUSTOM_DIR = path.join(HOME, 'wallpapers');
for (const d of [HOME, CUSTOM_DIR]) { try { fs.mkdirSync(d, { recursive: true }); } catch {} }
app.setPath('userData', path.join(HOME, 'electron-userdata'));
function log(...args) { try { if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 1024 * 1024) fs.writeFileSync(LOG_FILE, ''); fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ` + args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' ') + '\n', 'utf8'); } catch {} }
function defaults() { return { enabled: true, theme: 'luoxiaohei', customActive: false, customWallpaper: '', opacity: THEMES.luoxiaohei.defaultOpacity, veil: THEMES.luoxiaohei.defaultVeil, motion: true }; }
function normalize(raw) {
  const d = defaults(); raw = raw && typeof raw === 'object' ? raw : {}; const theme = THEMES[raw.theme] ? raw.theme : d.theme;
  const cf = typeof raw.customWallpaper === 'string' && raw.customWallpaper && path.basename(raw.customWallpaper) === raw.customWallpaper ? raw.customWallpaper : '';
  const clamp = (v, lo, hi, fb) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb; };
  return { enabled: raw.enabled !== false, theme, customActive: !!raw.customActive && !!cf, customWallpaper: cf, opacity: clamp(raw.opacity, .06, .6, THEMES[theme].defaultOpacity), veil: clamp(raw.veil, 0, .82, THEMES[theme].defaultVeil), motion: raw.motion !== false };
}
let state = defaults(), fileSig = '';
function readState() { try { return normalize(JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'))); } catch { return defaults(); } }
function statSig() { try { const st = fs.statSync(SETTINGS_FILE); return `${st.mtimeMs}:${st.size}`; } catch { return ''; } }
state = readState(); fileSig = statSig();
function themeView(id) { const t = THEMES[id] || THEMES.luoxiaohei; return { ...t, wallpaperUrl: pathToFileURL(path.join(WALLPAPER_DIR, t.wallpaper)).href }; }
function viewState() {
  const a = state; let wallpaperUrl = themeView(a.theme).wallpaperUrl;
  if (a.customActive && a.customWallpaper) { const p = path.join(CUSTOM_DIR, a.customWallpaper); if (fs.existsSync(p)) { let mt = 0; try { mt = fs.statSync(p).mtimeMs; } catch {} wallpaperUrl = pathToFileURL(p).href + `?v=${Math.round(mt)}`; } }
  const appearance = { enabled: a.enabled, theme: a.theme, customActive: a.customActive, opacity: a.opacity, veil: a.veil, motion: a.motion };
  return { settings: { appearance }, themes: Object.fromEntries(THEME_ORDER.map(id => [id, themeView(id)])), wallpaperUrl, reading: { speaking: false } };
}

let frame = { windows: [], foregroundHwnd: 0, foregroundPid: 0, foregroundClass: '', foregroundRect: { x: 0, y: 0, w: 0, h: 0 } };
const overlays = new Map();
let bridge = null, quitting = false, parentPid = 0;
const argv = process.argv.slice(1); const pidx = argv.indexOf('--parent-pid'); if (pidx >= 0) parentPid = parseInt(argv[pidx + 1], 10) || 0;

function broadcast() { const vs = viewState(); for (const ov of overlays.values()) if (!ov.isDestroyed()) { try { ov.webContents.send('theme:state', vs); } catch {} } }
function startBridge() {
  const ps = path.join(APP_DIR, 'bridge', 'codex-window-bridge.ps1');
  const shell = process.env.SystemRoot ? path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe') : 'powershell.exe';
  try { bridge = spawn(shell, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps, '-SettingsPath', SETTINGS_FILE], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { log('bridge spawn failed', String(e)); return; }
  let buf = ''; bridge.stdout.setEncoding('utf8');
  bridge.stdout.on('data', chunk => { buf += chunk; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line) continue; try { const msg = JSON.parse(line); if (msg.type === 'frame') { const prevFg = frame.foregroundHwnd; frame = { windows: Array.isArray(msg.windows) ? msg.windows : [], foregroundHwnd: Number(msg.foregroundHwnd || 0), foregroundPid: Number(msg.foregroundPid || 0), foregroundClass: String(msg.foregroundClass || ''), foregroundRect: { x: Number(msg.foregroundX || 0), y: Number(msg.foregroundY || 0), w: Number(msg.foregroundW || 0), h: Number(msg.foregroundH || 0) } }; if (frame.foregroundHwnd !== prevFg) log('foreground', frame.foregroundHwnd, frame.foregroundPid, frame.windows.map(w => w.hwnd)); updateOverlays(); } } catch {} } });
  bridge.stderr.setEncoding('utf8'); bridge.stderr.on('data', d => { const s = String(d).trim(); if (s) log('bridge err', s.slice(0, 300)); });
  bridge.on('exit', code => { bridge = null; if (!quitting) setTimeout(startBridge, 1800); });
}
function overlapArea(a, b) { const w = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)); const h = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)); return w * h; }
function shouldShow() {
  if (!state.enabled) return false;
  const fg = frame.foregroundHwnd, fpid = frame.foregroundPid, fcls = frame.foregroundClass || '';
  // Codex itself (or one of its dialogs / popups) is active: always show.
  if (frame.windows.some(w => Number(w.hwnd) === fg)) return true;
  if (fpid && frame.windows.some(w => Number(w.pid) === fpid) && /Chrome_WidgetWin/i.test(fcls)) return true;
  const fr = frame.foregroundRect || { x: 0, y: 0, w: 0, h: 0 };
  // Another app on another monitor does not cover Codex: keep the wallpaper steady instead of blinking off.
  for (const w of frame.windows) {
    if (!w.visible || w.iconic) continue;
    if (!fr.w || !fr.h) return true;
    const area = overlapArea(fr, { x: Number(w.x), y: Number(w.y), w: Number(w.w), h: Number(w.h) });
    const ratio = area / Math.max(1, Number(w.w) * Number(w.h));
    if (ratio < 0.06) return true;
  }
  return false;
}
function makeOverlay(rec) {
  const win = new BrowserWindow({ x: rec.x, y: rec.y, width: Math.max(1, rec.w), height: Math.max(1, rec.h), frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, alwaysOnTop: true, skipTaskbar: true, focusable: false, show: false, roundedCorners: false, webPreferences: { preload: path.join(APP_DIR, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  try { win.setIgnoreMouseEvents(true, { forward: false }); win.setAlwaysOnTop(true, 'screen-saver'); win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true }); } catch {}
  win.loadFile(path.join(APP_DIR, 'overlay.html'));
  win.webContents.on('did-finish-load', () => { try { win.webContents.send('theme:state', viewState()); } catch {} updateOverlays(); });
  overlays.set(Number(rec.hwnd), win); log('overlay create', rec.hwnd, rec.x, rec.y, rec.w, rec.h); return win;
}
function updateOverlays() {
  const show = shouldShow(), seen = new Set();
  for (const rec of frame.windows) {
    const hwnd = Number(rec.hwnd); if (!hwnd) continue; seen.add(hwnd);
    let ov = overlays.get(hwnd); if (!ov || ov.isDestroyed()) ov = makeOverlay(rec);
    const b = { x: Math.round(rec.x), y: Math.round(rec.y), width: Math.max(1, Math.round(rec.w)), height: Math.max(1, Math.round(rec.h)) };
    let cur = null; try { cur = ov.getBounds(); } catch {}
    if (!cur || cur.x !== b.x || cur.y !== b.y || cur.width !== b.width || cur.height !== b.height) { try { ov.setBounds(b); } catch {} }
    const visibleNow = show && rec.visible && !rec.iconic;
    if (visibleNow) { if (!ov.isVisible()) { try { ov.showInactive(); } catch {} log('overlay show', hwnd); } try { ov.setAlwaysOnTop(true, 'screen-saver'); } catch {} }
    else if (ov.isVisible()) { try { ov.hide(); } catch {} log('overlay hide', hwnd); }
  }
  for (const [hwnd, ov] of [...overlays.entries()]) if (!seen.has(hwnd)) { try { ov.destroy(); } catch {} overlays.delete(hwnd); }
}
function checkParent() { if (!parentPid) return; try { process.kill(parentPid, 0); } catch { quitting = true; app.quit(); } }

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else {
  app.whenReady().then(() => {
    try { fs.writeFileSync(PID_FILE, String(process.pid), 'utf8'); } catch {}
    ipcMain.handle('theme:get-state', () => viewState());
    startBridge();
    setInterval(() => {
      const sig = statSig(); if (sig && sig !== fileSig) { fileSig = sig; const next = readState(); if (JSON.stringify(next) !== JSON.stringify(state)) { state = next; log('state reloaded', { theme: state.theme, enabled: state.enabled, custom: state.customActive }); broadcast(); updateOverlays(); } }
      checkParent();
    }, 320);
    log('helper ready', { pid: process.pid, parentPid, theme: state.theme, enabled: state.enabled });
  });
  app.on('window-all-closed', () => {});
  app.on('before-quit', () => { quitting = true; });
  app.on('will-quit', () => { if (bridge) { try { bridge.kill(); } catch {} } try { if (fs.existsSync(PID_FILE) && fs.readFileSync(PID_FILE, 'utf8').trim() === String(process.pid)) fs.unlinkSync(PID_FILE); } catch {} });
  process.on('uncaughtException', e => log('uncaught', String(e && e.stack || e)));
}
