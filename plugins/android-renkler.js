// Android'in açık / koyu renkleri: src/theme.ts'teki PALETTE'ten res/values/colors.xml (açık) ve res/values-night/colors.xml (koyu)
// yazılır; tema bunları PlatformColor('@color/mm_<ad>') ile okur. Tek kaynak PALETTE'tir, burada renk yazılmaz.
const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidColors, withAndroidColorsNight } = require('expo/config-plugins');

// '#RRGGBB' ya da 'rgba(r,g,b,a)' → Android'in '#AARRGGBB' biçimi
function androidColor(value) {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) return `#FF${hex[1].toUpperCase()}`;
  const rgba = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(value);
  if (!rgba) throw new Error(`android-renkler: tanınmayan renk ${value}`);
  const [r, g, b] = rgba.slice(1, 4).map(Number);
  return `#${[Math.round(Number(rgba[4]) * 255), r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function readPalette(source) {
  const block = /export const PALETTE = \{\n([\s\S]*?)\n\} as const;/.exec(source);
  if (!block) throw new Error('android-renkler: src/theme.ts içinde PALETTE bulunamadı');
  return block[1].split('\n').filter((line) => /^\s*\w+\s*:/.test(line)).map((line) => {
    const m = /^\s*(\w+)\s*:\s*\['([^']+)',\s*'([^']+)'\]/.exec(line);
    if (!m) throw new Error(`android-renkler: okunamayan satır ${line.trim()}`);
    return { name: `mm_${m[1]}`, light: androidColor(m[2]), dark: androidColor(m[3]) };
  });
}

module.exports = function withAndroidRenkler(config) {
  const palette = () => readPalette(fs.readFileSync(path.join(__dirname, '..', 'src', 'theme.ts'), 'utf8'));
  const put = (key) => (mod) => {
    for (const color of palette()) mod.modResults = AndroidConfig.Colors.assignColorValue(mod.modResults, { name: color.name, value: color[key] });
    return mod;
  };
  return withAndroidColorsNight(withAndroidColors(config, put('light')), put('dark'));
};
module.exports.readPalette = readPalette;
module.exports.androidColor = androidColor;
