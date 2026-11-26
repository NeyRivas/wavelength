/**
 * Stock-footage reel: real video clips cut on the music's beats, a punch-in
 * zoom on every cut, and an animated text layer (rendered in Chromium with a
 * transparent background) composited on top, plus the music track.
 *
 * Usage: node stock-reel.mjs <media-dir> <out.mp4>
 *   <media-dir>/hd/<id>.mp4      clips (Mixkit free license, no attribution needed)
 *   <media-dir>/music/<id>.mp3   track (Mixkit free license)
 *   <media-dir>/app/home.png     phone screenshot of sameeeish.com
 *
 * Media is not kept in git (size); the reel config below says which files.
 */

import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("/opt/node22/lib/node_modules/playwright");
const [, , MEDIA, OUTFILE = "stock-reel.mp4"] = process.argv;
const HERE = new URL(".", import.meta.url).pathname;
const W = 1080;
const H = 1920;
const FPS = 30;

// ── Reel: couples rapid fire, real footage ───────────────────────────────
const MUSIC = { file: "music/837.mp3", offset: 0.116, bpm: 117.45 }; // first beat at 0.116 s
const BEAT = 60 / MUSIC.bpm;
const b = (n) => n * BEAT;
const SEGMENTS = [
  { kind: "hook", clip: 42266, from: 0, to: 4, start: 2.0, x: 0.6, zoom: [1.0, 1.14] },
  { kind: "q", clip: 51657, from: 4, to: 6, start: 3.0, x: 0.7, a: "Beach", b: "Mountains" },
  { kind: "q", clip: 8885, from: 6, to: 8, start: 2.5, x: 0.68, a: "Texting", b: "Calling" },
  { kind: "q", clip: 28240, from: 8, to: 10, start: 4.0, x: 0.62, a: "Night in", b: "Night out" },
  {
    kind: "q",
    clip: 47850,
    from: 10,
    to: 12,
    start: 1.5,
    x: 0.48,
    label: "Who says sorry first?",
    a: "Me",
    b: "You",
  },
  { kind: "q", clip: 29952, from: 12, to: 14, start: 3.0, x: 0.33, a: "Plan it", b: "Wing it" },
  {
    kind: "q",
    clip: 39998,
    from: 14,
    to: 16,
    start: 2.0,
    x: 0.52,
    label: "Who's the better driver?",
    a: "Me",
    b: "You",
  },
  { kind: "app", clip: 6644, from: 16, to: 20, start: 3.0, x: 0.62, zoom: [1.0, 1.08] },
  { kind: "end", clip: 42257, from: 20, to: 26, start: 2.0, x: 0.42, zoom: [1.0, 1.1] },
];
const DURATION = b(26);

// ── 1. Video track: crop to 9:16, punch-in zoom, cut on beats ───────────
function probe(file) {
  const [w, h] = execFileSync("ffprobe", [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=width,height",
    "-of",
    "csv=p=0",
    file,
  ])
    .toString()
    .trim()
    .split(",")
    .map(Number);
  return { w, h };
}

const TMP = join(MEDIA, ".build");
rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });
const list = [];
SEGMENTS.forEach((s, i) => {
  const src = join(MEDIA, "hd", `${s.clip}.mp4`);
  const { w, h } = probe(src);
  const cw = Math.round((h * 9) / 16 / 2) * 2;
  const cx = Math.max(0, Math.min(w - cw, Math.round(s.x * w - cw / 2)));
  const dur = b(s.to) - b(s.from);
  const n = Math.round(dur * FPS);
  // Question cuts slam in (1.12 → 1.0 in 8 frames) then drift; others push in slowly.
  const z = s.zoom
    ? `${s.zoom[0]}+${s.zoom[1] - s.zoom[0]}*on/${n}`
    : `if(lt(on,8),1.12-0.12*on/8,1+0.04*(on-8)/${n})`;
  const out = join(TMP, `seg${i}.mp4`);
  execFileSync("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-ss",
    String(s.start),
    "-i",
    src,
    "-vf",
    `fps=${FPS},crop=${cw}:${h}:${cx}:0,scale=${W * 2}:${H * 2}:flags=lanczos,` +
      `zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=${FPS},` +
      `eq=saturation=1.12:contrast=1.04,setsar=1`,
    "-frames:v",
    String(n),
    "-an",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "16",
    "-pix_fmt",
    "yuv420p",
    out,
  ]);
  list.push(`file '${out}'`);
});
writeFileSync(join(TMP, "list.txt"), list.join("\n"));
const VIDEO = join(TMP, "video.mp4");
execFileSync("ffmpeg", [
  "-y",
  "-loglevel",
  "error",
  "-f",
  "concat",
  "-safe",
  "0",
  "-i",
  join(TMP, "list.txt"),
  "-c",
  "copy",
  VIDEO,
]);

// ── 2. Text layer: HTML/CSS keyframes, captured with a transparent background
const font = (f) => readFileSync(join(HERE, "fonts", f)).toString("base64");
const phone = readFileSync(join(MEDIA, "app", "home.png")).toString("base64");
const d = (x) => `${x.toFixed(3)}s`;
const LAV = "#c9c3f4";
const INK = "#181820";

const parts = [];
SEGMENTS.forEach((s, i) => {
  const t0 = b(s.from);
  const t1 = b(s.to);
  // No fill: hidden before its start and after its end.
  const life = `animation:life ${d(t1 - t0)} linear ${d(t0)}`;
  if (i > 0)
    parts.push(`<div class="flash" style="animation:flash .16s ease-out ${d(t0)} forwards"></div>`);
  if (s.kind === "hook") {
    parts.push(`<section class="seg" style="${life}">
  <div class="big hook"><span class="w" style="animation-delay:${d(b(0))}">Answer</span> <span class="w" style="animation-delay:${d(b(1))}">at the</span><br><em class="w" style="animation-delay:${d(b(2))}">same time.</em></div>
  <div class="sub w" style="animation-delay:${d(b(3))}">No thinking. Go. 👀</div>
</section>`);
  } else if (s.kind === "q") {
    const n = SEGMENTS.filter((x) => x.kind === "q").indexOf(s) + 1;
    parts.push(`<section class="seg" style="${life}">
  <span class="pill">${n}/6</span>
  ${s.label ? `<div class="label w" style="animation-delay:${d(t0)}">${s.label}</div>` : ""}
  <div class="big q"><span class="w slam" style="animation-delay:${d(t0)}">${s.a}</span><br>
  <em class="w" style="animation-delay:${d(t0 + BEAT)}">or</em> <span class="w slam" style="animation-delay:${d(t0 + BEAT)}">${s.b}</span></div>
</section>`);
  } else if (s.kind === "app") {
    parts.push(`<section class="seg" style="${life}">
  <div class="top w" style="animation-delay:${d(t0)}">Now do it <em>for real</em> 👇</div>
  <div class="phone" style="animation:phonein .55s cubic-bezier(.2,1.2,.4,1) ${d(t0 + 0.15)} both"><img src="data:image/png;base64,${phone}" alt=""></div>
  <span class="ripple" style="animation:ripple .6s ease-out ${d(t0 + BEAT * 2.2)} both"></span>
</section>`);
  } else {
    parts.push(`<section class="seg endseg" style="${life}">
  <div class="dim" style="animation:fadein .3s ${d(t0)} both"></div>
  <div class="big end"><span class="w" style="animation-delay:${d(t0)}">How many</span><br><span class="w" style="animation-delay:${d(t0 + BEAT)}">did you</span> <em class="w" style="animation-delay:${d(t0 + BEAT * 2)}">match?</em></div>
  <span class="cta w" style="animation-delay:${d(t0 + BEAT * 3)}">Play free → link in bio</span>
  <div class="brandbig w" style="animation-delay:${d(t0 + BEAT * 4)}"><i></i>Sameeeish</div>
</section>`);
  }
});

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Fraunces;src:url(data:font/woff2;base64,${font("fraunces.woff2")}) format("woff2");font-weight:100 900}
@font-face{font-family:Fraunces;src:url(data:font/woff2;base64,${font("fraunces-italic.woff2")}) format("woff2");font-weight:100 900;font-style:italic}
@font-face{font-family:Nunito;src:url(data:font/woff2;base64,${font("nunito.woff2")}) format("woff2");font-weight:200 1000}
*{box-sizing:border-box;margin:0}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:transparent;color:#fff;font-family:Nunito}
.shadeT{position:absolute;left:0;right:0;top:0;height:560px;background:linear-gradient(180deg,rgba(0,0,0,.55),rgba(0,0,0,0))}
.shadeB{position:absolute;left:0;right:0;bottom:0;height:1100px;background:linear-gradient(0deg,rgba(0,0,0,.72) 0%,rgba(0,0,0,.45) 45%,rgba(0,0,0,0))}
.brand{position:absolute;left:90px;top:250px;display:flex;align-items:center;gap:14px;font-family:Fraunces;font-weight:600;font-size:42px;text-shadow:0 2px 12px rgba(0,0,0,.4)}
.brand i,.brandbig i{width:38px;height:38px;border-radius:50%;border:5px solid ${LAV};display:grid;place-items:center}
.brand i::after,.brandbig i::after{content:"";width:12px;height:12px;border-radius:50%;background:#fff}
.seg{position:absolute;inset:0;opacity:0}
@keyframes life{0%,100%{opacity:1}}
.big{position:absolute;left:80px;right:80px;font-family:Fraunces;font-weight:700;line-height:.98;letter-spacing:-.02em;text-shadow:0 6px 30px rgba(0,0,0,.45)}
.big em,.top em{font-style:italic;font-weight:600;color:${LAV}}
.hook{top:900px;font-size:150px}
.sub{position:absolute;left:84px;top:1260px;font-weight:900;font-size:52px}
.q{top:960px;font-size:168px}
.label{position:absolute;left:84px;right:84px;top:820px;font-family:Fraunces;font-style:italic;font-weight:600;font-size:76px;color:${LAV};text-shadow:0 4px 20px rgba(0,0,0,.5)}
.pill{position:absolute;right:84px;top:250px;font-weight:900;font-size:36px;background:${LAV};color:${INK};padding:10px 26px;border-radius:999px}
.w{display:inline-block;opacity:0;transform:translateY(60px) scale(.8);animation:pop .28s cubic-bezier(.2,1.5,.4,1) both}
.slam{transform:scale(1.9);animation-name:slam}
@keyframes pop{to{opacity:1;transform:none}}
@keyframes slam{from{opacity:0;transform:scale(1.9)}to{opacity:1;transform:none}}
.flash{position:absolute;inset:0;background:#fff;opacity:0}
@keyframes flash{0%{opacity:.45}100%{opacity:0}}
.top{position:absolute;left:80px;right:80px;top:380px;font-family:Fraunces;font-weight:700;font-size:96px;line-height:1;text-shadow:0 6px 30px rgba(0,0,0,.45)}
.phone{position:absolute;left:50%;top:640px;width:560px;height:1180px;margin-left:-280px;border-radius:70px;border:14px solid #111;overflow:hidden;background:#fff;
  box-shadow:0 50px 120px rgba(0,0,0,.6)}
.phone img{width:100%;display:block}
@keyframes phonein{from{transform:translateY(900px) rotate(8deg)}to{transform:rotate(-3deg)}}
.ripple{position:absolute;left:520px;top:1010px;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;border:6px solid #fff;opacity:0}
@keyframes ripple{0%{opacity:.9;transform:scale(.4)}100%{opacity:0;transform:scale(2.4)}}
.dim{position:absolute;inset:0;background:rgba(24,24,32,.55);opacity:0}
@keyframes fadein{to{opacity:1}}
.end{top:700px;font-size:150px}
.cta{position:absolute;left:84px;top:1110px;font-weight:900;font-size:46px;background:${LAV};color:${INK};padding:28px 48px;border-radius:999px}
.brandbig{position:absolute;left:84px;top:1260px;display:flex;align-items:center;gap:16px;font-family:Fraunces;font-weight:600;font-size:56px}
@keyframes hide{to{opacity:0}}
</style></head><body>
<div class="shadeT"></div><div class="shadeB"></div>
<div class="brand" style="animation:hide .01s ${d(b(20))} forwards"><i></i>Sameeeish</div>
${parts.join("\n")}
</body></html>`;

const FR = join(TMP, "ov");
mkdirSync(FR, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
const total = Math.round(DURATION * FPS);
for (let f = 0; f < total; f++) {
  await page.evaluate(
    (t) => {
      for (const a of document.getAnimations()) {
        a.pause();
        a.currentTime = t;
      }
    },
    (f / FPS) * 1000,
  );
  await page.screenshot({
    path: join(FR, `${String(f).padStart(4, "0")}.png`),
    omitBackground: true,
  });
}
await browser.close();

// ── 3. Composite + music ────────────────────────────────────────────────
execFileSync("ffmpeg", [
  "-y",
  "-loglevel",
  "error",
  "-i",
  VIDEO,
  "-framerate",
  String(FPS),
  "-i",
  join(FR, "%04d.png"),
  "-i",
  join(MEDIA, MUSIC.file),
  "-filter_complex",
  `[0:v][1:v]overlay=0:0:format=auto,format=yuv420p[v];` +
    `[2:a]atrim=start=${MUSIC.offset},asetpts=PTS-STARTPTS,afade=t=out:st=${(DURATION - 0.8).toFixed(2)}:d=0.8[a]`,
  "-map",
  "[v]",
  "-map",
  "[a]",
  "-t",
  DURATION.toFixed(3),
  "-c:v",
  "libx264",
  "-preset",
  "medium",
  "-crf",
  "18",
  "-c:a",
  "aac",
  "-b:a",
  "192k",
  "-movflags",
  "+faststart",
  OUTFILE,
]);
rmSync(TMP, { recursive: true, force: true });
console.log(`✓ ${OUTFILE} (${DURATION.toFixed(1)} s)`);
