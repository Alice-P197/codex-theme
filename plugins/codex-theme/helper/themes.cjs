'use strict';
// Codex 妆造 theme registry. 罗小黑战记 artwork belongs to its original rights holders; it is used here for local personal customisation only, not redistributed.
const THEMES = {
  luoxiaohei: {
    id: 'luoxiaohei', name: '罗小黑', kicker: '罗小黑战记',
    subtitle: '官方原画 · 罗小黑与比丢', tagline: '《罗小黑战记》原画主题：罗小黑和比丢的午后。',
    accent: '#7DE3C0', accent2: '#C8F59A', paper: '#ECF8F0', glow: '125,227,192', deep: '#030B09',
    wallpaper: 'luoxiaohei.jpg', defaultOpacity: 0.20, defaultVeil: 0.42, particles: 'leaves',
    native: { surface: '#04120F', ink: '#E7F5EE', accent: '#56D3A8', contrast: 47, opaqueWindows: true }
  },
  gufeng: {
    id: 'gufeng', name: '青岚', kicker: '古风主题',
    subtitle: '远山 · 飞瀑 · 墨竹', tagline: '一卷青绿山水，落在案前。',
    accent: '#D9B977', accent2: '#8FC7B2', paper: '#F2E9D2', glow: '217,185,119', deep: '#061110',
    wallpaper: 'gufeng.svg', defaultOpacity: 0.27, defaultVeil: 0.30, particles: 'petals',
    native: { surface: '#081613', ink: '#EFE6D0', accent: '#C5A05E', contrast: 46, opaqueWindows: true }
  },
  aurora: {
    id: 'aurora', name: '夜航', kicker: '极光主题',
    subtitle: '星野 · 极光 · 冰湖', tagline: '极夜无声，光在赶路。',
    accent: '#5FE5D5', accent2: '#8FB7FF', paper: '#E6FAFF', glow: '95,229,213', deep: '#030B15',
    wallpaper: 'aurora.svg', defaultOpacity: 0.27, defaultVeil: 0.28, particles: 'stars',
    native: { surface: '#04111F', ink: '#E4F4FF', accent: '#52D8DE', contrast: 49, opaqueWindows: true }
  },
  sunset: {
    id: 'sunset', name: '鎏金', kicker: '落日主题',
    subtitle: '云海 · 赤日 · 金尘', tagline: '把最后一线金色，留在窗口。',
    accent: '#FFB15C', accent2: '#F58B5A', paper: '#FFF2DF', glow: '255,177,92', deep: '#120908',
    wallpaper: 'sunset.svg', defaultOpacity: 0.26, defaultVeil: 0.30, particles: 'embers',
    native: { surface: '#1A0E0A', ink: '#FBECDA', accent: '#F09953', contrast: 46, opaqueWindows: true }
  }
};
const THEME_ORDER = ['luoxiaohei', 'gufeng', 'aurora', 'sunset'];
module.exports = { THEMES, THEME_ORDER };
