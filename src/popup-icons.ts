const SVG_NS = 'http://www.w3.org/2000/svg';

export type PopupIconName =
  | 'settings'
  | 'code'
  | 'external'
  | 'check'
  | 'key'
  | 'refresh'
  | 'alert'
  | 'close'
  | 'compass'
  | 'sun'
  | 'moon'
  | 'library'
  | 'plus'
  | 'pen'
  | 'layers'
  | 'hash'
  | 'users'
  | 'clock'
  | 'bookOpen'
  | 'link'
  | 'search'
  | 'sliders'
  | 'trash'
  | 'upload'
  | 'flask'
  | 'play'
  | 'store'
  | 'download';

interface SvgNodeDef {
  tag: 'path' | 'circle' | 'polyline' | 'line' | 'rect' | 'polygon';
  attrs: Record<string, string>;
}

const ICON_DEFS: Record<PopupIconName, SvgNodeDef[]> = {
  settings: [
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '3' } },
    {
      tag: 'path',
      attrs: {
        d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
      },
    },
  ],
  code: [
    { tag: 'polyline', attrs: { points: '16 18 22 12 16 6' } },
    { tag: 'polyline', attrs: { points: '8 6 2 12 8 18' } },
    { tag: 'line', attrs: { x1: '14', y1: '4', x2: '10', y2: '20' } },
  ],
  external: [
    { tag: 'path', attrs: { d: 'M14 5h5v5' } },
    { tag: 'path', attrs: { d: 'M10 14L19 5' } },
    { tag: 'path', attrs: { d: 'M19 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5' } },
  ],
  check: [{ tag: 'polyline', attrs: { points: '20 6 9 17 4 12' } }],
  key: [
    { tag: 'circle', attrs: { cx: '7.5', cy: '15.5', r: '4.5' } },
    { tag: 'path', attrs: { d: 'M21 2l-9.6 9.6' } },
    { tag: 'path', attrs: { d: 'M15.5 7.5l3 3L21 8l-3-3' } },
  ],
  refresh: [
    { tag: 'path', attrs: { d: 'M21 12a9 9 0 1 1-2.64-6.36' } },
    { tag: 'polyline', attrs: { points: '21 3 21 9 15 9' } },
  ],
  alert: [
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '9' } },
    { tag: 'line', attrs: { x1: '12', y1: '8', x2: '12', y2: '12' } },
    { tag: 'line', attrs: { x1: '12', y1: '16', x2: '12.01', y2: '16' } },
  ],
  close: [
    { tag: 'line', attrs: { x1: '18', y1: '6', x2: '6', y2: '18' } },
    { tag: 'line', attrs: { x1: '6', y1: '6', x2: '18', y2: '18' } },
  ],
  compass: [
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '9' } },
    { tag: 'polygon', attrs: { points: '16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76' } },
  ],
  sun: [
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '4' } },
    { tag: 'line', attrs: { x1: '12', y1: '2', x2: '12', y2: '4' } },
    { tag: 'line', attrs: { x1: '12', y1: '20', x2: '12', y2: '22' } },
    { tag: 'line', attrs: { x1: '4.93', y1: '4.93', x2: '6.34', y2: '6.34' } },
    { tag: 'line', attrs: { x1: '17.66', y1: '17.66', x2: '19.07', y2: '19.07' } },
    { tag: 'line', attrs: { x1: '2', y1: '12', x2: '4', y2: '12' } },
    { tag: 'line', attrs: { x1: '20', y1: '12', x2: '22', y2: '12' } },
    { tag: 'line', attrs: { x1: '6.34', y1: '17.66', x2: '4.93', y2: '19.07' } },
    { tag: 'line', attrs: { x1: '19.07', y1: '4.93', x2: '17.66', y2: '6.34' } },
  ],
  moon: [
    { tag: 'path', attrs: { d: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z' } },
  ],
  library: [
    { tag: 'rect', attrs: { x: '3', y: '3', width: '7', height: '7', rx: '1.5' } },
    { tag: 'rect', attrs: { x: '14', y: '3', width: '7', height: '7', rx: '1.5' } },
    { tag: 'rect', attrs: { x: '3', y: '14', width: '7', height: '7', rx: '1.5' } },
    { tag: 'rect', attrs: { x: '14', y: '14', width: '7', height: '7', rx: '1.5' } },
  ],
  plus: [
    { tag: 'line', attrs: { x1: '12', y1: '5', x2: '12', y2: '19' } },
    { tag: 'line', attrs: { x1: '5', y1: '12', x2: '19', y2: '12' } },
  ],
  pen: [
    { tag: 'path', attrs: { d: 'M12 20h9' } },
    { tag: 'path', attrs: { d: 'M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z' } },
  ],
  layers: [
    { tag: 'polygon', attrs: { points: '12 2 2 7 12 12 22 7 12 2' } },
    { tag: 'polyline', attrs: { points: '2 17 12 22 22 17' } },
    { tag: 'polyline', attrs: { points: '2 12 12 17 22 12' } },
  ],
  hash: [
    { tag: 'line', attrs: { x1: '4', y1: '9', x2: '20', y2: '9' } },
    { tag: 'line', attrs: { x1: '4', y1: '15', x2: '20', y2: '15' } },
    { tag: 'line', attrs: { x1: '10', y1: '3', x2: '8', y2: '21' } },
    { tag: 'line', attrs: { x1: '16', y1: '3', x2: '14', y2: '21' } },
  ],
  users: [
    { tag: 'path', attrs: { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' } },
    { tag: 'circle', attrs: { cx: '9', cy: '7', r: '4' } },
    { tag: 'path', attrs: { d: 'M22 21v-2a4 4 0 0 0-3-3.87' } },
    { tag: 'path', attrs: { d: 'M16 3.13a4 4 0 0 1 0 7.75' } },
  ],
  clock: [
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '9' } },
    { tag: 'polyline', attrs: { points: '12 7 12 12 15.5 14' } },
  ],
  bookOpen: [
    { tag: 'path', attrs: { d: 'M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z' } },
    { tag: 'path', attrs: { d: 'M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z' } },
  ],
  link: [
    { tag: 'path', attrs: { d: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71' } },
    { tag: 'path', attrs: { d: 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71' } },
  ],
  search: [
    { tag: 'circle', attrs: { cx: '11', cy: '11', r: '7' } },
    { tag: 'line', attrs: { x1: '21', y1: '21', x2: '16.65', y2: '16.65' } },
  ],
  sliders: [
    { tag: 'line', attrs: { x1: '3', y1: '6', x2: '7', y2: '6' } },
    { tag: 'circle', attrs: { cx: '9', cy: '6', r: '2' } },
    { tag: 'line', attrs: { x1: '11', y1: '6', x2: '21', y2: '6' } },
    { tag: 'line', attrs: { x1: '3', y1: '12', x2: '13', y2: '12' } },
    { tag: 'circle', attrs: { cx: '15', cy: '12', r: '2' } },
    { tag: 'line', attrs: { x1: '17', y1: '12', x2: '21', y2: '12' } },
    { tag: 'line', attrs: { x1: '3', y1: '18', x2: '8', y2: '18' } },
    { tag: 'circle', attrs: { cx: '10', cy: '18', r: '2' } },
    { tag: 'line', attrs: { x1: '12', y1: '18', x2: '21', y2: '18' } },
  ],
  trash: [
    { tag: 'polyline', attrs: { points: '3 6 5 6 21 6' } },
    { tag: 'path', attrs: { d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' } },
    { tag: 'line', attrs: { x1: '10', y1: '11', x2: '10', y2: '17' } },
    { tag: 'line', attrs: { x1: '14', y1: '11', x2: '14', y2: '17' } },
    { tag: 'path', attrs: { d: 'M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2' } },
  ],
  upload: [
    { tag: 'path', attrs: { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' } },
    { tag: 'polyline', attrs: { points: '17 8 12 3 7 8' } },
    { tag: 'line', attrs: { x1: '12', y1: '3', x2: '12', y2: '15' } },
  ],
  flask: [
    { tag: 'line', attrs: { x1: '9', y1: '3', x2: '15', y2: '3' } },
    { tag: 'path', attrs: { d: 'M10 3v6.5L5.2 18a2 2 0 0 0 1.7 3h10.2a2 2 0 0 0 1.7-3L14 9.5V3' } },
    { tag: 'line', attrs: { x1: '7.5', y1: '15', x2: '16.5', y2: '15' } },
  ],
  play: [
    { tag: 'polygon', attrs: { points: '6 4 20 12 6 20 6 4' } },
  ],
  store: [
    { tag: 'path', attrs: { d: 'M3 9l1.5-5h15L21 9' } },
    { tag: 'path', attrs: { d: 'M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0' } },
    { tag: 'path', attrs: { d: 'M5 12v8h14v-8' } },
  ],
  download: [
    { tag: 'path', attrs: { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' } },
    { tag: 'polyline', attrs: { points: '7 10 12 15 17 10' } },
    { tag: 'line', attrs: { x1: '12', y1: '15', x2: '12', y2: '3' } },
  ],
};

export function createSvgIcon(doc: Document, name: PopupIconName, size = 16): SVGSVGElement {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const def of ICON_DEFS[name]) {
    const child = doc.createElementNS(SVG_NS, def.tag);
    for (const [key, value] of Object.entries(def.attrs)) {
      child.setAttribute(key, value);
    }
    svg.appendChild(child);
  }
  return svg;
}
