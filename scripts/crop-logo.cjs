/**
 * Build a clean Conserige brand mark PNG.
 *
 * Source: assets/<original>.png  (gold mark on a black square canvas)
 * Output: apps/web/public/brand/logo.png      — 512x512, TRANSPARENT background,
 *         apps/web/src/app/icon.png           — 192x192 favicon
 *         apps/web/src/app/apple-icon.png     — 180x180 iOS icon
 *         apps/web/public/brand/og.png        — 1200x630 social card
 *
 * Steps:
 *   1) Auto-detect the gold emblem's bounding box (non-black pixels).
 *   2) Extract a tight square around it, with zero breathing room so the
 *      rounded-square mark fills the canvas edge-to-edge.
 *   3) Use a luminance threshold to mask out the surrounding black to alpha.
 *      The gold pattern is bright; the surround is near-zero. We promote the
 *      whole image to RGBA and clear pixels darker than a threshold.
 */
const sharp = require("sharp");
const path = require("path");
const fs = require("fs");

const SRC_CANDIDATES = [
  path.resolve(
    __dirname,
    "..",
    "assets",
    "c__Users_Admin_AppData_Roaming_Cursor_User_workspaceStorage_4894ea7f7a7a87aee582921986e981dc_images_7d20e1ac-e139-4602-acec-ba7c756a323b-f113cedf-9cf3-46ca-ac07-1c84f0b70b33.png",
  ),
  path.resolve(__dirname, "..", "apps", "web", "public", "brand", "logo.src.png"),
];
let SRC = SRC_CANDIDATES.find((p) => fs.existsSync(p));
if (!SRC) {
  // The original was overwritten in a previous run — locate any png in the
  // assets dir that's plausibly the source.
  const assetsDir = path.resolve(__dirname, "..", "assets");
  if (fs.existsSync(assetsDir)) {
    const found = fs
      .readdirSync(assetsDir)
      .filter((f) => f.toLowerCase().endsWith(".png"))
      .map((f) => path.join(assetsDir, f));
    if (found.length) SRC = found[0];
  }
}
if (!SRC) throw new Error("Could not locate source logo PNG.");

// ── tunable constants ─────────────────────────────────────────────────
// Pixel intensity (sum of R+G+B) below which a pixel is considered background.
// The gold mark's darkest visible pixels are well above 90, the surround is ~0.
const BG_THRESHOLD = 90;
// How many pixels of background to keep at each edge after the bbox crop.
const PADDING_PX = 0;

const OUT_FULL = path.resolve(__dirname, "..", "apps", "web", "public", "brand", "logo.png");
const OUT_FAV = path.resolve(__dirname, "..", "apps", "web", "src", "app", "icon.png");
const OUT_APPLE = path.resolve(__dirname, "..", "apps", "web", "src", "app", "apple-icon.png");
const OUT_OG = path.resolve(__dirname, "..", "apps", "web", "public", "brand", "og.png");

(async () => {
  const meta = await sharp(SRC).metadata();
  console.log("Source:", SRC, meta.width + "x" + meta.height);

  // 1) Detect bounding box.
  const { data, info } = await sharp(SRC).raw().toBuffer({ resolveWithObject: true });
  let minX = info.width,
    minY = info.height,
    maxX = 0,
    maxY = 0;
  const ch = info.channels;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * ch;
      const a = ch === 4 ? data[i + 3] : 255;
      if (a < 16) continue;
      if (data[i] + data[i + 1] + data[i + 2] > BG_THRESHOLD) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Square it.
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const side = Math.max(w, h) + PADDING_PX * 2;
  const cx = minX + w / 2;
  const cy = minY + h / 2;
  const sqLeft = Math.max(0, Math.round(cx - side / 2));
  const sqTop = Math.max(0, Math.round(cy - side / 2));
  const sqW = Math.min(side, info.width - sqLeft);
  const sqH = Math.min(side, info.height - sqTop);
  console.log("Cropping", { sqLeft, sqTop, sqW, sqH });

  // 2) Extract square + 3) Drop background pixels to transparent.
  const cropped = await sharp(SRC)
    .extract({ left: sqLeft, top: sqTop, width: sqW, height: sqH })
    .resize(1024, 1024, { fit: "cover" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const px = cropped.data;
  const N = cropped.info.width * cropped.info.height;
  for (let p = 0; p < N; p++) {
    const o = p * 4;
    const r = px[o],
      g = px[o + 1],
      b = px[o + 2];
    const lum = r + g + b;
    if (lum < BG_THRESHOLD) {
      // background: fully transparent
      px[o] = 0;
      px[o + 1] = 0;
      px[o + 2] = 0;
      px[o + 3] = 0;
    } else if (lum < BG_THRESHOLD + 80) {
      // soft anti-alias edge: scale alpha so the mark feathers cleanly
      const a = Math.min(255, Math.round(((lum - BG_THRESHOLD) / 80) * 255));
      px[o + 3] = a;
    }
  }

  await sharp(px, {
    raw: { width: cropped.info.width, height: cropped.info.height, channels: 4 },
  })
    .resize(512, 512)
    .png({ compressionLevel: 9 })
    .toFile(OUT_FULL);
  console.log("Wrote", OUT_FULL);

  // Favicons / iOS icon — keep transparency so they live on any browser theme.
  await sharp(OUT_FULL).resize(192, 192).toFile(OUT_FAV);
  await sharp(OUT_FULL).resize(180, 180).toFile(OUT_APPLE);

  // OG card — emblem on cream surface for link previews.
  await sharp({
    create: {
      width: 1200,
      height: 630,
      channels: 4,
      background: { r: 250, g: 246, b: 235, alpha: 1 },
    },
  })
    .composite([
      {
        input: await sharp(OUT_FULL).resize(420, 420).png().toBuffer(),
        top: Math.round((630 - 420) / 2),
        left: 140,
      },
    ])
    .png()
    .toFile(OUT_OG);

  console.log("Done.");
})();
