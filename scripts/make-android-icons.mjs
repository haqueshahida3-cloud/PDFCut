// Renders the Android launcher icons from public/icon.svg into
// android/app/src/main/res. Run with: npm run icons:android
//
//   mipmap-<density>/ic_launcher.png            legacy icon (the full tile)
//   mipmap-<density>/ic_launcher_round.png      the same, masked to a circle
//   mipmap-<density>/ic_launcher_foreground.png adaptive icon: the page alone, centred in the 108dp
//                                               canvas so launcher masks never cut into it
//   drawable/ic_launcher_background.xml         adaptive icon background (the tile's purple gradient)
//   values{,-night}/colors.xml                  theme and splash colours
//
// The launch screen is not drawn here: values/styles.xml uses Theme.SplashScreen, which shows the
// adaptive icon's foreground on the splash background colour (Android 12+ and, through the
// androidx compat library, older versions too).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const res = 'android/app/src/main/res';
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const LIGHT = '#f4f5f9';
const DARK = '#0e1016';

const icon = readFileSync('public/icon.svg');
const iconPng = (size) => sharp(icon, { density: 384 }).resize(size, size).png().toBuffer();

// The adaptive foreground is the page artwork from icon.svg without the purple tile. The tile
// becomes the background layer, so the handles of the cut line get a white fill to stay visible
// where they stick out past the page.
const foreground = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="page" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#e9e7ff"/>
    </linearGradient>
  </defs>
  <g transform="translate(256 256) scale(0.8) translate(-256 -264)">
    <path d="M150 96h150l84 84v236a16 16 0 0 1-16 16H150a16 16 0 0 1-16-16V112a16 16 0 0 1 16-16z" fill="url(#page)"/>
    <path d="M300 96v64a20 20 0 0 0 20 20h64" fill="none" stroke="#c4b5fd" stroke-width="10" stroke-linejoin="round"/>
    <line x1="120" y1="290" x2="392" y2="290" stroke="#6366f1" stroke-width="14" stroke-linecap="round" stroke-dasharray="26 22"/>
    <circle cx="142" cy="290" r="26" fill="#ffffff" stroke="#6366f1" stroke-width="12"/>
    <circle cx="370" cy="290" r="26" fill="#ffffff" stroke="#6366f1" stroke-width="12"/>
    <rect x="170" y="150" width="120" height="16" rx="8" fill="#c7d2fe"/>
    <rect x="170" y="184" width="150" height="16" rx="8" fill="#c7d2fe"/>
    <rect x="170" y="218" width="96" height="16" rx="8" fill="#c7d2fe"/>
  </g>
</svg>`;

const circle = (size) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`);

let written = 0;

for (const [density, scale] of Object.entries(DENSITIES)) {
  const dir = `${res}/mipmap-${density}`;
  mkdirSync(dir, { recursive: true });

  // Legacy icons: 48dp, with the tile's own rounded corners.
  const legacy = Math.round(48 * scale);
  const tile = await iconPng(legacy);
  await sharp(tile).toFile(`${dir}/ic_launcher.png`);
  await sharp(tile).composite([{ input: circle(legacy), blend: 'dest-in' }]).png().toFile(`${dir}/ic_launcher_round.png`);

  // Adaptive foreground: 108dp canvas, artwork kept inside the 66dp safe zone.
  const adaptive = Math.round(108 * scale);
  await sharp(Buffer.from(foreground), { density: 384 }).resize(adaptive, adaptive).png().toFile(`${dir}/ic_launcher_foreground.png`);
  written += 3;
}

// Adaptive background: the same diagonal gradient as the tile in icon.svg.
writeFileSync(
  `${res}/drawable/ic_launcher_background.xml`,
  `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path android:pathData="M0,0h108v108h-108z">
        <aapt:attr name="android:fillColor">
            <gradient
                android:type="linear"
                android:startX="0"
                android:startY="0"
                android:endX="108"
                android:endY="108">
                <item android:offset="0" android:color="#FF6366F1" />
                <item android:offset="1" android:color="#FF7C3AED" />
            </gradient>
        </aapt:attr>
    </path>
</vector>
`,
);
writeFileSync(
  `${res}/values/ic_launcher_background.xml`,
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#6366F1</color>
</resources>
`,
);

// The adaptive icon uses the gradient drawable; the colour above stays as a plain fallback.
for (const name of ['ic_launcher', 'ic_launcher_round']) {
  writeFileSync(
    `${res}/mipmap-anydpi-v26/${name}.xml`,
    `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`,
  );
}

// Theme colours. The Capacitor template's styles.xml refers to colorPrimary, colorPrimaryDark and
// colorAccent, and the Android 12+ system splash uses windowSplashScreenBackground below.
mkdirSync(`${res}/values-night`, { recursive: true });
const colors = (splash, primaryDark) => `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#6366F1</color>
    <color name="colorPrimaryDark">${primaryDark}</color>
    <color name="colorAccent">#7C3AED</color>
    <color name="splash_background">${splash}</color>
</resources>
`;
writeFileSync(`${res}/values/colors.xml`, colors(LIGHT, '#4F46E5'));
writeFileSync(`${res}/values-night/colors.xml`, colors(DARK, '#0E1016'));

console.log(`Android launcher icons written (${written} PNG files).`);
