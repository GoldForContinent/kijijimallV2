import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

/* Images live in public/img so the demo works fully offline.
   Real photos are pre-downloaded there; if one is missing, a
   deterministic gradient SVG placeholder is generated instead. */
export const imgDir = path.join(process.cwd(), "public", "img");
mkdirSync(imgDir, { recursive: true });

export const hueOf = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
};

export const img = (id: number, w: number, h: number, ext = "jpeg") => {
  const real = `p${id}-${w}x${h}.${ext}`;
  if (existsSync(path.join(imgDir, real))) return `/img/${real}`;

  const name = `p${id}-${w}x${h}.svg`;
  const hue = hueOf(`${id}:${w}:${h}`);
  const hue2 = (hue + 38) % 360;
  const r = Math.min(w, h);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="hsl(${hue} 42% 30%)"/>
<stop offset="1" stop-color="hsl(${hue2} 48% 13%)"/>
</linearGradient></defs>
<rect width="${w}" height="${h}" fill="url(#g)"/>
<circle cx="${Math.round(w * 0.82)}" cy="${Math.round(h * 0.18)}" r="${Math.round(r * 0.38)}" fill="hsl(${hue} 65% 62%)" opacity="0.14"/>
<circle cx="${Math.round(w * 0.14)}" cy="${Math.round(h * 0.86)}" r="${Math.round(r * 0.3)}" fill="hsl(${hue2} 70% 65%)" opacity="0.12"/>
<circle cx="${Math.round(w * 0.55)}" cy="${Math.round(h * 0.72)}" r="${Math.round(r * 0.16)}" fill="hsl(${(hue + 180) % 360} 60% 70%)" opacity="0.10"/>
</svg>`;
  writeFileSync(path.join(imgDir, name), svg);
  return `/img/${name}`;
};

export const H = 3600_000;
export const now = Date.now();
export const later = (h: number) => new Date(now + h * H);
export const ago = (h: number) => new Date(now - h * H);