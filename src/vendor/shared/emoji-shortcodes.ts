/**
 * Zero-dependency curated Discourse / GitHub emoji shortcodes (`:smile:`, `:fire:`, etc.).
 * Converts known `:code:` tokens to native Unicode emoji without mangling URLs,
 * timestamps (`12:30:00`), or unknown `:foo:` sequences.
 */

export const EMOJI_SHORTCODES: Readonly<Record<string, string>> = Object.freeze({
  // Faces & reactions
  smile: '😄',
  grinning: '😀',
  grin: '😁',
  joy: '😂',
  rofl: '🤣',
  sweat_smile: '😅',
  wink: '😉',
  blush: '😊',
  innocent: '😇',
  slightly_smiling_face: '🙂',
  upside_down_face: '🙃',
  melting_face: '🫠',
  relieved: '😌',
  heart_eyes: '😍',
  star_struck: '🤩',
  kissing_heart: '😘',
  yum: '😋',
  stuck_out_tongue: '😛',
  stuck_out_tongue_winking_eye: '😜',
  zany_face: '🤪',
  thinking: '🤔',
  saluting_face: '🫡',
  shushing_face: '🤫',
  neutral_face: '😐',
  expressionless: '😑',
  unamused: '😒',
  roll_eyes: '🙄',
  grimacing: '😬',
  smirk: '😏',
  pensive: '😔',
  sleepy: '😪',
  sleeping: '😴',
  yawning_face: '🥱',
  sweat: '😓',
  confused: '😕',
  worried: '😟',
  slightly_frowning_face: '🙁',
  cry: '😢',
  sob: '😭',
  pleading_face: '🥺',
  holding_back_tears: '🥹',
  triumph: '😤',
  angry: '😠',
  rage: '😡',
  scream: '😱',
  flushed: '😳',
  exploding_head: '🤯',
  sunglasses: '😎',
  nerd_face: '🤓',
  monocle_face: '🧐',
  partying_face: '🥳',
  dizzy_face: '😵',
  clown_face: '🤡',
  hug: '🤗',
  hugs: '🤗',

  // Gestures & people
  thumbsup: '👍',
  '+1': '👍',
  thumbsdown: '👎',
  '-1': '👎',
  clap: '👏',
  pray: '🙏',
  ok_hand: '👌',
  wave: '👋',
  raised_hands: '🙌',
  muscle: '💪',
  handshake: '🤝',
  v: '✌️',
  writing_hand: '✍️',
  eyes: '👀',
  shrug: '🤷',
  facepalm: '🤦',

  // Hearts & symbols
  heart: '❤️',
  orange_heart: '🧡',
  yellow_heart: '💛',
  green_heart: '💚',
  blue_heart: '💙',
  purple_heart: '💜',
  white_heart: '🤍',
  broken_heart: '💔',
  sparkling_heart: '💖',
  fire: '🔥',
  sparkles: '✨',
  star: '⭐',
  star2: '🌟',
  '100': '💯',
  tada: '🎉',
  confetti_ball: '🎊',
  rocket: '🚀',
  bulb: '💡',
  crown: '👑',
  trophy: '🏆',
  gem: '💎',
  check: '✅',
  white_check_mark: '✅',
  x: '❌',
  warning: '⚠️',
  question: '❓',
  exclamation: '❗',
  zzz: '💤',
  boom: '💥',
  zap: '⚡',
  rainbow: '🌈',
  cherry_blossom: '🌸',
  rose: '🌹',

  // Media, culture & critters
  book: '📖',
  books: '📚',
  memo: '📝',
  movie_camera: '🎥',
  clapper: '🎬',
  tv: '📺',
  video_game: '🎮',
  headphones: '🎧',
  musical_note: '🎵',
  notes: '🎶',
  art: '🎨',
  camera: '📷',
  coffee: '☕',
  tea: '🍵',
  cake: '🍰',
  ramen: '🍜',
  popcorn: '🍿',
  dog: '🐶',
  cat: '🐱',
  fox: '🦊',
  penguin: '🐧',
  ghost: '👻',
  skull: '💀',
  robot: '🤖',
});

const URL_SEGMENT_RE = /https?:\/\/[^\s<>"')\]}]+/gi;
const SHORTCODE_SCAN_RE = /:([a-zA-Z0-9_+-]{1,32}):/g;
const ASCII_WORD_RE = /[A-Za-z0-9_]/;

export function lookupEmojiShortcode(code: string): string | undefined {
  const key = code.toLowerCase();
  return Object.prototype.hasOwnProperty.call(EMOJI_SHORTCODES, key)
    ? EMOJI_SHORTCODES[key]
    : undefined;
}

function replaceShortcodesInPlainSegment(segment: string): string {
  if (!segment.includes(':')) return segment;
  let result = '';
  let lastIndex = 0;
  SHORTCODE_SCAN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = SHORTCODE_SCAN_RE.exec(segment)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    const prevCh = start > 0 ? segment[start - 1] : '';
    const nextCh = end < segment.length ? segment[end] : '';
    const emoji =
      (!prevCh || !ASCII_WORD_RE.test(prevCh)) && (!nextCh || !ASCII_WORD_RE.test(nextCh))
        ? lookupEmojiShortcode(match[1])
        : undefined;
    if (emoji) {
      result += segment.slice(lastIndex, start) + emoji;
      lastIndex = end;
    } else {
      // Advance just past the opening colon so overlapping sequences like `:foo:smile:` still match `:smile:`.
      SHORTCODE_SCAN_RE.lastIndex = start + 1;
    }
  }
  return lastIndex === 0 ? segment : result + segment.slice(lastIndex);
}

/**
 * Replaces known `:shortcode:` tokens with native Unicode emoji.
 * Preserves URLs (`https://...`), timestamps (`12:30:00`), and unknown `:foo:` literally.
 */
export function replaceEmojiShortcodes(text: string): string {
  const input = String(text ?? '');
  if (!input.includes(':')) return input;
  let out = '';
  let cursor = 0;
  URL_SEGMENT_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = URL_SEGMENT_RE.exec(input)) !== null) {
    if (match.index > cursor) {
      out += replaceShortcodesInPlainSegment(input.slice(cursor, match.index));
    }
    out += match[0];
    cursor = match.index + match[0].length;
  }
  if (cursor < input.length) {
    out += replaceShortcodesInPlainSegment(input.slice(cursor));
  }
  return out;
}
