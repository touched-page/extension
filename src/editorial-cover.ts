import type { WorkCategory } from './vendor/widgets/index.js';

const PALETTES: Record<WorkCategory, { bgStart: string; bgEnd: string; accent: string; badge: string }> = {
  game: { bgStart: '#0D1B38', bgEnd: '#172554', accent: '#60A5FA', badge: 'GAME' },
  book: { bgStart: '#111827', bgEnd: '#1E293B', accent: '#93C5FD', badge: 'BOOK' },
  screen: { bgStart: '#0B1328', bgEnd: '#1E1B4B', accent: '#818CF8', badge: 'SCREEN' },
  audio: { bgStart: '#0A1E2E', bgEnd: '#164E63', accent: '#38BDF8', badge: 'AUDIO' },
  other: { bgStart: '#0F172A', bgEnd: '#1E293B', accent: '#60A5FA', badge: 'TOUCHED' },
};

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch]!);
}

function wrapTitleLines(raw: string): string[] {
  const clean = raw.replace(/\s+/g, ' ').trim() || 'Untitled';
  if (clean.length <= 10) return [clean];
  const lines: string[] = [];
  let cursor = 0;
  while (cursor < clean.length && lines.length < 3) {
    const slice = clean.slice(cursor, cursor + 10);
    lines.push(cursor + 10 < clean.length && lines.length === 2 ? `${slice.slice(0, 9)}…` : slice);
    cursor += 10;
  }
  return lines;
}

/** Generate a bespoke 2:3 SVG editorial poster data URI so missing/broken covers never break layout. */
export function makeExtensionCoverDataUri(
  title: string,
  subtitle?: string,
  category: WorkCategory = 'other',
): string {
  const palette = PALETTES[category] ?? PALETTES.other;
  const lines = wrapTitleLines(title);
  const sub = (subtitle?.trim() || palette.badge).slice(0, 26);
  const startY = 308 - (lines.length - 1) * 18;
  const titleSvg = lines
    .map(
      (line, idx) =>
        `<text x="150" y="${startY + idx * 34}" fill="#F1F5F9" font-family="Inter,PingFang SC,Noto Sans SC,sans-serif" font-size="24" font-weight="600">${escapeXml(line)}</text>`,
    )
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450" viewBox="0 0 300 450">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop stop-color="${palette.bgStart}"/>
        <stop offset="1" stop-color="${palette.bgEnd}"/>
      </linearGradient>
      <radialGradient id="glow" cx="0.5" cy="0.34" r="0.6">
        <stop stop-color="${palette.accent}" stop-opacity="0.28"/>
        <stop offset="1" stop-color="${palette.bgStart}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="300" height="450" fill="url(#g)"/>
    <rect width="300" height="450" fill="url(#glow)"/>
    <g fill="none" stroke="${palette.accent}">
      <rect x="16" y="16" width="268" height="418" rx="6" stroke-opacity="0.32"/>
      <path d="M32 82V32H82M218 418H268V368" stroke-opacity="0.55" stroke-width="1.5"/>
      <circle cx="150" cy="154" r="68" stroke-opacity="0.26"/>
      <circle cx="150" cy="154" r="46" stroke-opacity="0.16"/>
      <path d="M84 154H216M150 88V220" stroke-opacity="0.18"/>
      <path d="M126 254H174" stroke-width="2" stroke-opacity="0.72"/>
    </g>
    <circle cx="198" cy="106" r="4" fill="${palette.accent}"/>
    <g text-anchor="middle">
      ${titleSvg}
      <text x="150" y="392" fill="${palette.accent}" font-family="Inter,sans-serif" font-size="11" letter-spacing="2">${escapeXml(sub.toUpperCase())}</text>
    </g>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg).replace(/'/g, '%27')}`;
}
