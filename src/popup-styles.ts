import { POPUP_LINK_STYLES } from './popup-link-styles';
import { POPUP_RULES_STYLES } from './popup-rules-styles';

const DARK_TOKENS = `
  --tp-bg: #0B1120;
  --tp-bg-solid: #131B2E;
  --tp-bg-glass: rgba(19, 27, 46, 0.82);
  --tp-bg-elevated: rgba(23, 33, 56, 0.78);
  --tp-bg-inset: #0D1526;
  --tp-ink: #F1F5F9;
  --tp-ink-secondary: #94A3B8;
  --tp-ink-muted: #8496B0;
  --tp-accent: #60A5FA;
  --tp-accent-hover: #93C5FD;
  --tp-accent-solid: #3B82F6;
  --tp-accent-solid-hover: #2563EB;
  --tp-accent-soft: rgba(59, 130, 246, 0.18);
  --tp-accent-glow: rgba(59, 130, 246, 0.24);
  --tp-rose-bg: rgba(225, 29, 72, 0.18);
  --tp-rose-ink: #FB7185;
  --tp-amber-bg: rgba(245, 158, 11, 0.16);
  --tp-amber-ink: #FBBF24;
  --tp-emerald-bg: rgba(16, 185, 129, 0.16);
  --tp-emerald-ink: #34D399;
  --tp-archive-active: #1E293B;
  --tp-border: rgba(148, 163, 184, 0.14);
  --tp-border-strong: rgba(148, 163, 184, 0.26);
  --tp-rim: inset 0 1px 0 rgba(255, 255, 255, 0.08);
  --tp-shadow: 0 12px 28px -8px rgba(2, 6, 23, 0.68);
  --tp-seg-shadow: 0 2px 6px rgba(2, 6, 23, 0.42);
  --tp-hero-scrim: radial-gradient(380px 160px at 72px 50%, rgba(59, 130, 246, 0.18), transparent 72%), linear-gradient(90deg, rgba(11, 17, 32, 0.24) 0%, rgba(11, 17, 32, 0.56) 48%, rgba(11, 17, 32, 0.84) 100%), linear-gradient(180deg, rgba(11, 17, 32, 0.2) 0%, rgba(11, 17, 32, 0.72) 78%, #0B1120 100%);
  --tp-hero-bg-opacity: 0.60;
  --tp-top-glow: radial-gradient(90% 140px at 50% 0%, rgba(59, 130, 246, 0.16), transparent 72%);
  --tp-scroll-thumb: rgba(148, 163, 184, 0.28);
  --tp-scroll-thumb-hover: rgba(148, 163, 184, 0.5);
  color-scheme: dark;
`;

const LIGHT_TOKENS = `
  --tp-bg: #F4F6FA;
  --tp-bg-solid: #FFFFFF;
  --tp-bg-glass: rgba(255, 255, 255, 0.86);
  --tp-bg-elevated: rgba(255, 255, 255, 0.92);
  --tp-bg-inset: #EAEFF6;
  --tp-ink: #0F172A;
  --tp-ink-secondary: #475569;
  --tp-ink-muted: #52627A;
  --tp-accent: #2563EB;
  --tp-accent-hover: #1D4ED8;
  --tp-accent-solid: #2563EB;
  --tp-accent-solid-hover: #1D4ED8;
  --tp-accent-soft: rgba(37, 99, 235, 0.11);
  --tp-accent-glow: rgba(37, 99, 235, 0.16);
  --tp-rose-bg: rgba(225, 29, 72, 0.1);
  --tp-rose-ink: #BE123C;
  --tp-amber-bg: #FEF3C7;
  --tp-amber-ink: #B45309;
  --tp-emerald-bg: #ECFDF5;
  --tp-emerald-ink: #047857;
  --tp-archive-active: #334155;
  --tp-border: rgba(15, 23, 42, 0.09);
  --tp-border-strong: rgba(15, 23, 42, 0.17);
  --tp-rim: inset 0 1px 0 rgba(255, 255, 255, 0.92);
  --tp-shadow: 0 10px 24px -6px rgba(15, 23, 42, 0.14);
  --tp-seg-shadow: 0 1px 3px rgba(15, 23, 42, 0.1);
  --tp-hero-scrim: radial-gradient(360px 150px at 72px 50%, rgba(37, 99, 235, 0.12), transparent 72%), linear-gradient(90deg, rgba(244, 246, 250, 0.36) 0%, rgba(244, 246, 250, 0.66) 50%, rgba(244, 246, 250, 0.88) 100%), linear-gradient(180deg, rgba(244, 246, 250, 0.26) 0%, rgba(244, 246, 250, 0.78) 78%, #F4F6FA 100%);
  --tp-hero-bg-opacity: 0.34;
  --tp-top-glow: radial-gradient(90% 130px at 50% 0%, rgba(37, 99, 235, 0.09), transparent 72%);
  --tp-scroll-thumb: rgba(71, 85, 105, 0.26);
  --tp-scroll-thumb-hover: rgba(71, 85, 105, 0.46);
  color-scheme: light;
`;

export const POPUP_STYLES = `
  :host {
    ${DARK_TOKENS}
    --tp-font-sans: "Inter", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "PingFang SC", "PingFang TC", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Pretendard", "Apple SD Gothic Neo", "Noto Sans SC", "Noto Sans TC", "Noto Sans JP", "Noto Sans KR", "Malgun Gothic", "Yu Gothic", "Microsoft YaHei", sans-serif;
    --tp-font-mono: "JetBrains Mono", "SFMono-Regular", Consolas, monospace;
    --tp-tier-5-bg: linear-gradient(135deg, #E11D48, #BE123C);
    --tp-tier-4-bg: linear-gradient(135deg, #D97706, #B45309);
    --tp-tier-3-bg: linear-gradient(135deg, #059669, #047857);
    --tp-tier-2-bg: linear-gradient(135deg, #475569, #334155);
    --tp-tier-1-bg: linear-gradient(135deg, #9F1239, #881337);
    display: block; color: var(--tp-ink); background: var(--tp-bg);
    font: 13px/1.5 var(--tp-font-sans); font-variant-numeric: tabular-nums;
    line-break: strict; -webkit-font-smoothing: antialiased;
  }
  @media (prefers-color-scheme: light) { :host(:not([data-theme="dark"])) { ${LIGHT_TOKENS} } }
  :host([data-theme="light"]) { ${LIGHT_TOKENS} }
  :host([data-theme="dark"]) { ${DARK_TOKENS} }

  :lang(ko) { word-break: keep-all; }
  *, *::before, *::after { box-sizing: border-box; }
  [hidden] { display: none !important; }
  ::selection { background: var(--tp-accent-soft); color: var(--tp-ink); }

  *::-webkit-scrollbar { width: 5px; height: 5px; background: transparent; }
  *::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
  *::-webkit-scrollbar-corner, *::-webkit-scrollbar-track { background: transparent; }
  *::-webkit-scrollbar-thumb { background: var(--tp-scroll-thumb); border-radius: 999px; }
  *::-webkit-scrollbar-thumb:hover { background: var(--tp-scroll-thumb-hover); }
  @supports not selector(::-webkit-scrollbar) {
    * { scrollbar-width: thin; scrollbar-color: var(--tp-scroll-thumb) transparent; }
  }

  .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }

  button, input, select, textarea { font: inherit; color: inherit; }
  button:focus-visible, a:focus-visible, input:focus-visible, textarea:focus-visible { outline: 2px solid var(--tp-accent); outline-offset: 2px; }
  a { color: var(--tp-accent); text-decoration: none; text-underline-offset: 3px; transition: color 0.15s ease; }
  a:hover { color: var(--tp-accent-hover); }

  main.tp-shell {
    position: relative; display: flex; flex-direction: column; width: 100%; max-width: 960px;
    margin: 0 auto; min-height: var(--tp-shell-min-h, auto); max-height: var(--tp-shell-max-h, none);
    background: var(--tp-top-glow), var(--tp-bg); overflow: hidden; container-type: inline-size;
  }

  /* Sticky Blue-Glass Topbar */
  .tp-topbar {
    flex-shrink: 0; position: sticky; top: 0; z-index: 24;
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    height: 46px; padding: 0 12px 0 14px;
    background: var(--tp-bg-glass); backdrop-filter: blur(18px) saturate(165%); -webkit-backdrop-filter: blur(18px) saturate(165%);
    border-bottom: 1px solid var(--tp-border); box-shadow: var(--tp-rim);
  }
  .tp-brand { display: inline-flex; align-items: center; gap: 7px; font-size: 14px; font-weight: 700; letter-spacing: -0.03em; color: var(--tp-ink); white-space: nowrap; }
  .tp-brand-icon { width: 20px; height: 20px; border-radius: 50%; flex-shrink: 0; display: block; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.16); }
  .tp-brand-wordmark { display: inline-flex; align-items: baseline; line-height: 1; }
  .tp-brand-dot-accent { color: #F75B47; font-weight: 800; }
  .tp-brand-page { font-weight: 500; color: var(--tp-ink-muted); }
  .tp-topbar-right { display: flex; align-items: center; gap: 5px; min-width: 0; }

  .tp-conn-pill {
    display: inline-flex; align-items: center; gap: 5px; max-width: 132px; height: 28px; padding: 0 9px;
    border-radius: 999px; border: 1px solid var(--tp-border); background: var(--tp-bg-elevated);
    font-size: 12px; font-weight: 500; color: var(--tp-ink-secondary); cursor: pointer;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
  }
  .tp-conn-pill:hover { border-color: var(--tp-border-strong); color: var(--tp-ink); }
  .tp-conn-dot { width: 6px; height: 6px; border-radius: 999px; flex-shrink: 0; background: var(--tp-ink-muted); }
  .tp-conn-dot[data-state="ok"] { background: var(--tp-emerald-ink); box-shadow: 0 0 6px var(--tp-emerald-bg); }
  .tp-conn-dot[data-state="error"] { background: var(--tp-amber-ink); }
  .tp-conn-text { overflow: hidden; text-overflow: ellipsis; }

  .tp-cap-badge { display: inline-flex; align-items: center; padding: 2px 7px; border-radius: 999px; font-size: 11px; font-weight: 600; white-space: nowrap; }
  .tp-cap-badge[data-tone="public"] { background: var(--tp-emerald-bg); color: var(--tp-emerald-ink); }
  .tp-cap-badge[data-tone="private"] { background: var(--tp-amber-bg); color: var(--tp-amber-ink); }

  .tp-icon-btn {
    display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
    width: 30px; height: 30px; padding: 0; border-radius: 8px;
    border: 1px solid var(--tp-border); background: transparent; color: var(--tp-ink-secondary);
    cursor: pointer; transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.12s ease;
  }
  .tp-icon-btn:hover, .tp-icon-btn[aria-expanded="true"] { background: var(--tp-bg-elevated); border-color: var(--tp-border-strong); color: var(--tp-ink); }
  .tp-icon-btn:active { transform: scale(0.95); }
  .tp-icon-btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .tp-icon-btn[data-copied="true"] { border-color: var(--tp-emerald-ink); color: var(--tp-emerald-ink); background: var(--tp-emerald-bg); }
  .tp-icon-btn.tp-mini-btn { width: 24px; height: 24px; border-radius: 6px; }

  /* Collapsible Connection Drawer */
  .tp-conn-panel {
    flex-shrink: 0; padding: 10px 14px; background: var(--tp-bg-solid);
    border-bottom: 1px solid var(--tp-border); display: flex; flex-direction: column; gap: 7px;
  }
  .tp-conn-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .tp-conn-title { font-size: 12.5px; font-weight: 650; color: var(--tp-ink); display: inline-flex; align-items: center; gap: 6px; }
  .tp-inline-link { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 500; white-space: nowrap; }
  .tp-conn-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 12px; color: var(--tp-ink-secondary); }
  .tp-conn-fields { display: grid; gap: 6px; }
  .tp-conn-actions { display: flex; align-items: center; gap: 7px; }
  .conn-submit {
    flex: 1; height: 32px; padding: 0 14px; border: 0; border-radius: 8px;
    background: linear-gradient(135deg, #3B82F6, #2563EB); color: #FFFFFF;
    font-size: 12.5px; font-weight: 600; cursor: pointer;
    box-shadow: 0 4px 12px -2px var(--tp-accent-glow); transition: filter 0.15s ease, opacity 0.15s ease;
  }
  .conn-submit:hover { filter: brightness(1.08); }
  .conn-submit:disabled { opacity: 0.55; cursor: wait; }

  .tp-status-msg { margin: 0; padding: 6px 9px; border-radius: 8px; font-size: 12px; line-height: 1.4; display: flex; align-items: flex-start; gap: 6px; }
  .tp-status-msg svg { flex-shrink: 0; margin-top: 2px; }
  .tp-status-msg[data-tone="error"] { background: var(--tp-rose-bg); color: var(--tp-rose-ink); }
  .tp-status-msg[data-tone="success"] { background: var(--tp-emerald-bg); color: var(--tp-emerald-ink); }
  .tp-status-msg[data-tone="info"] { background: var(--tp-accent-soft); color: var(--tp-accent); }

  /* Emby Ambient Work Hero */
  .tp-hero {
    flex-shrink: 0; position: relative; overflow: hidden;
    display: flex; align-items: center; gap: 10px; padding: 11px 14px;
    border-bottom: 1px solid var(--tp-border);
  }
  .tp-hero-bg { position: absolute; inset: -14px; z-index: 0; pointer-events: none; overflow: hidden; }
  .tp-hero-bg-img { width: 100%; height: 100%; object-fit: cover; filter: blur(24px) saturate(175%); transform: scale(1.22); opacity: var(--tp-hero-bg-opacity); }
  .tp-hero-scrim { position: absolute; inset: 0; z-index: 1; background: var(--tp-hero-scrim); pointer-events: none; }
  .tp-cover { position: relative; z-index: 2; width: 54px; height: 81px; flex-shrink: 0; border-radius: 7px; object-fit: cover; border: 1px solid var(--tp-border-strong); background: var(--tp-bg-inset); box-shadow: var(--tp-shadow); }
  .tp-hero-meta { position: relative; z-index: 2; flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
  .tp-source-row { display: flex; align-items: center; gap: 5px; min-width: 0; flex-wrap: nowrap; }
  .badge { display: inline-flex; align-items: center; flex-shrink: 0; padding: 1px 6px; border-radius: 5px; background: var(--tp-accent-soft); color: var(--tp-accent); font-size: 11px; font-weight: 600; }
  .badge.tp-ref {
    display: inline-block; background: transparent; padding: 0; color: var(--tp-ink-muted); font-family: var(--tp-font-mono);
    font-size: 10.5px; font-weight: 500; flex: 0 1 auto; min-width: 0; max-width: 100px;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .badge.tp-ref[data-wide="true"] { max-width: 190px; }
  .tp-saved-badge {
    display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; white-space: nowrap;
    padding: 1px 6px; border-radius: 999px;
    background: var(--tp-emerald-bg); color: var(--tp-emerald-ink); font-size: 10.5px; font-weight: 600;
  }
  .tp-saved-badge[data-tier="5"] { background: var(--tp-tier-5-bg); color: #FFFFFF; }
  .tp-saved-badge[data-tier="4"] { background: var(--tp-tier-4-bg); color: #FFFFFF; }
  .tp-saved-badge[data-tier="3"] { background: var(--tp-tier-3-bg); color: #FFFFFF; }
  .tp-saved-badge[data-tier="2"] { background: var(--tp-tier-2-bg); color: #FFFFFF; }
  .tp-saved-badge[data-tier="1"] { background: var(--tp-tier-1-bg); color: #FFFFFF; }
  .tp-hero-link { margin-left: auto; width: 24px; height: 24px; border-radius: 6px; border-color: transparent; }
  .tp-hero-link:hover { border-color: var(--tp-border-strong); }

  textarea[name="title"] {
    display: block; width: calc(100% + 10px); min-height: 0; border: 1px solid transparent; border-radius: 6px;
    padding: 2px 5px; margin: 0 -5px; background: transparent; color: var(--tp-ink); font-size: 14.5px; font-weight: 700;
    letter-spacing: -0.015em; line-height: 1.32; resize: none; overflow: hidden; caret-color: var(--tp-accent);
    transition: border-color 0.15s ease, background 0.15s ease;
  }
  textarea[name="title"]:hover { border-color: var(--tp-border); background: var(--tp-bg-elevated); }
  textarea[name="title"]:focus { border-color: var(--tp-accent); background: var(--tp-bg-solid); outline: none; }

  .tp-hero-foot { display: flex; align-items: center; gap: 8px; min-height: 18px; }
  .tp-meta-sub { font-size: 11.5px; color: var(--tp-ink-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tp-dirty-cue {
    margin-left: auto; display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0;
    font-size: 11px; font-weight: 500; color: var(--tp-amber-ink);
  }
  .tp-dirty-dot { width: 5px; height: 5px; border-radius: 999px; background: var(--tp-amber-ink); }

  /* 2-Tab Glass Switcher (< 680px) */
  .tp-tabs {
    flex-shrink: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px;
    padding: 6px 14px; background: var(--tp-bg-glass); border-bottom: 1px solid var(--tp-border);
  }
  .tp-tab-btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 5px;
    height: 30px; padding: 0 10px; border: 1px solid transparent; border-radius: 8px;
    background: transparent; color: var(--tp-ink-secondary); font-size: 12.5px; font-weight: 500;
    cursor: pointer; transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
  }
  .tp-tab-btn:hover { color: var(--tp-ink); }
  .tp-tab-btn[aria-selected="true"] {
    background: var(--tp-accent-soft); border-color: rgba(96, 165, 250, 0.24);
    color: var(--tp-accent); font-weight: 600;
  }
  .tp-tab-count {
    display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 17px;
    padding: 0 5px; border-radius: 999px; font-size: 11px; font-weight: 600;
    background: var(--tp-bg-inset); color: var(--tp-ink-secondary);
  }
  .tp-tab-btn[aria-selected="true"] .tp-tab-count { background: var(--tp-accent-solid); color: #FFFFFF; }

  /* Main Stage Layout */
  .layout { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
  .tp-form { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
  .tp-form-scroll {
    flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 12px 14px 14px;
    display: flex; flex-direction: column; gap: 11px;
  }
  .layout[data-active-tab="community"] > .tp-form { display: none; }
  .layout[data-active-tab="capture"] > aside.tp-drawer { display: none; }

  .tp-group { display: flex; flex-direction: column; gap: 7px; }
  .tp-field { display: flex; flex-direction: column; gap: 5px; }
  .tp-field-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
  .tp-field-label { font-size: 12px; font-weight: 550; color: var(--tp-ink-secondary); display: inline-flex; align-items: center; gap: 5px; }
  .tp-count-pill { font-size: 11px; font-weight: 600; color: var(--tp-accent); }

  input:not([type="checkbox"]), textarea:not([name="title"]) {
    width: 100%; border: 1px solid var(--tp-border); border-radius: 8px; padding: 7px 10px;
    background: var(--tp-bg-inset); color: var(--tp-ink); caret-color: var(--tp-accent);
    transition: border-color 0.15s ease, background 0.15s ease;
  }
  input:not([type="checkbox"])::placeholder, textarea:not([name="title"])::placeholder { color: var(--tp-ink-muted); }
  input:not([type="checkbox"]):hover, textarea:not([name="title"]):hover { border-color: var(--tp-border-strong); }
  input:not([type="checkbox"]):focus, textarea:not([name="title"]):focus { border-color: var(--tp-accent); background: var(--tp-bg-solid); outline: none; }
  input.tp-mono { font-family: var(--tp-font-mono); font-size: 12px; }
  textarea:not([name="title"]) { min-height: 66px; resize: vertical; line-height: 1.55; }

  /* Segmented Category Picker */
  .tp-seg {
    display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 2px; padding: 3px;
    border-radius: 9px; background: var(--tp-bg-inset); border: 1px solid var(--tp-border);
  }
  .tp-seg-btn {
    border: 0; border-radius: 6px; padding: 4px 3px; background: transparent;
    color: var(--tp-ink-secondary); font-size: 12px; font-weight: 500; cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
  }
  .tp-seg-btn:hover { color: var(--tp-ink); }
  .tp-seg-btn[aria-checked="true"] { background: var(--tp-bg-solid); color: var(--tp-ink); font-weight: 650; box-shadow: var(--tp-seg-shadow); }

  /* Layer 1: Playnite / Steam 7 System Lists */
  .stars { display: flex; flex-wrap: wrap; gap: 5px; }
  .stars button {
    min-width: 38px; text-align: center; border: 1px solid var(--tp-border); border-radius: 999px; padding: 4px 10px;
    background: var(--tp-bg-inset); color: var(--tp-ink-secondary); font-size: 12px; font-weight: 500;
    cursor: pointer; transition: transform 0.12s ease, border-color 0.15s ease, background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
  }
  .stars button:hover { border-color: var(--tp-border-strong); color: var(--tp-ink); }
  .stars button:active { transform: scale(0.96); }
  .stars button[aria-pressed="true"] { color: #FFFFFF; border-color: rgba(255, 255, 255, 0.16); font-weight: 650; }
  .stars button[data-system-list="ready"][aria-pressed="true"] { background: linear-gradient(135deg, #3B82F6, #2563EB); box-shadow: 0 3px 10px -2px var(--tp-accent-glow); }
  .stars button[data-rating-tier="5"][aria-pressed="true"] { background: var(--tp-tier-5-bg); box-shadow: 0 3px 10px -2px rgba(225, 29, 72, 0.35); }
  .stars button[data-rating-tier="4"][aria-pressed="true"] { background: var(--tp-tier-4-bg); box-shadow: 0 3px 10px -2px rgba(217, 119, 6, 0.32); }
  .stars button[data-rating-tier="3"][aria-pressed="true"] { background: var(--tp-tier-3-bg); box-shadow: 0 3px 10px -2px rgba(5, 150, 105, 0.32); }
  .stars button[data-rating-tier="2"][aria-pressed="true"] { background: var(--tp-tier-2-bg); }
  .stars button[data-rating-tier="1"][aria-pressed="true"] { background: var(--tp-tier-1-bg); }
  .stars button[data-system-list="archive"][aria-pressed="true"] { background: var(--tp-archive-active); border-color: var(--tp-border-strong); }

  /* Layer 2: Custom Theme Lists + Inline Creator */
  .tp-chip-row { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }
  .tp-topic-chip {
    display: inline-flex; align-items: center; gap: 4px; max-width: 100%;
    padding: 3px 9px; border-radius: 999px; border: 1px solid var(--tp-border);
    background: var(--tp-bg-inset); color: var(--tp-ink-secondary); font-size: 12px; font-weight: 500;
    cursor: pointer; transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }
  .tp-topic-chip:hover { border-color: var(--tp-border-strong); color: var(--tp-ink); }
  .tp-topic-chip[aria-pressed="true"] {
    background: var(--tp-accent-soft); border-color: var(--tp-accent); color: var(--tp-accent); font-weight: 600;
  }
  .tp-chip-more {
    border: 0; background: transparent; color: var(--tp-ink-muted); font-size: 11.5px; font-weight: 500;
    padding: 2px 6px; border-radius: 6px; cursor: pointer;
  }
  .tp-chip-more:hover { color: var(--tp-accent); background: var(--tp-accent-soft); }
  .tp-topic-creator { display: flex; align-items: center; gap: 5px; margin-top: 2px; }
  .tp-topic-creator input { flex: 1; min-width: 0; padding: 5px 9px; font-size: 12px; }
  .tp-topic-err { margin: 2px 0 0; font-size: 11.5px; color: var(--tp-rose-ink); }

  /* Layer 3 & 4: Active Tag Chips + Quick-Fill Suggestion Pills */
  .tp-suggest-row { display: flex; flex-wrap: wrap; gap: 4px; }
  .tp-suggest-chip {
    border: 1px solid var(--tp-border); border-radius: 999px; padding: 2px 8px;
    background: transparent; color: var(--tp-ink-muted); font-size: 11.5px; font-weight: 500;
    cursor: pointer; transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
  }
  .tp-suggest-chip:hover { border-color: var(--tp-accent); color: var(--tp-accent); background: var(--tp-accent-soft); }
  .tp-tag-preview { display: flex; flex-wrap: wrap; gap: 5px; }
  .tp-tag-chip {
    display: inline-flex; align-items: center; gap: 4px; max-width: 100%; padding: 2px 6px 2px 8px;
    border-radius: 999px; background: var(--tp-bg-elevated); border: 1px solid var(--tp-border);
    font-size: 11.5px; color: var(--tp-ink); overflow-wrap: anywhere;
  }
  .tp-tag-rm {
    display: inline-flex; align-items: center; justify-content: center; width: 15px; height: 15px;
    border: 0; border-radius: 999px; padding: 0; background: transparent; color: var(--tp-ink-muted); cursor: pointer;
  }
  .tp-tag-rm:hover { background: var(--tp-rose-bg); color: var(--tp-rose-ink); }
  .tp-tag-hint { margin: 0; font-size: 11px; color: var(--tp-ink-muted); }

  /* Toggles */
  .tp-toggles { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding-top: 2px; }
  .tp-check { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--tp-ink-secondary); cursor: pointer; user-select: none; }
  .tp-check input[type="checkbox"] { width: 14px; height: 14px; margin: 0; accent-color: var(--tp-accent-solid); cursor: pointer; }
  .tp-priv-hint { margin: 0; font-size: 11.5px; color: var(--tp-amber-ink); }

  /* Sticky Glass Bottom Action Footer */
  .tp-footer {
    flex-shrink: 0; padding: 9px 14px 10px; background: var(--tp-bg-glass);
    backdrop-filter: blur(18px) saturate(165%); -webkit-backdrop-filter: blur(18px) saturate(165%);
    border-top: 1px solid var(--tp-border); box-shadow: var(--tp-rim);
    display: flex; flex-direction: column; gap: 6px;
  }
  .tp-actions { display: flex; align-items: center; gap: 7px; }
  .primary {
    flex: 1; height: 34px; padding: 0 16px; border: 0; border-radius: 9px;
    background: linear-gradient(135deg, #3B82F6, #2563EB); color: #FFFFFF;
    font-size: 13px; font-weight: 650; cursor: pointer;
    box-shadow: 0 4px 14px -3px var(--tp-accent-glow);
    transition: filter 0.15s ease, transform 0.12s ease, opacity 0.15s ease;
  }
  .primary:hover { filter: brightness(1.08); }
  .primary:active { transform: scale(0.99); }
  .primary:disabled { opacity: 0.55; cursor: wait; }
  .primary[data-subordinate="true"] {
    background: var(--tp-bg-elevated); color: var(--tp-ink-secondary);
    border: 1px solid var(--tp-border-strong); box-shadow: none; font-weight: 600;
  }
  .primary[data-subordinate="true"]:hover {
    filter: none; border-color: var(--tp-accent); color: var(--tp-accent); background: var(--tp-accent-soft);
  }
  .tp-footer-meta { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 17px; }
  .tp-feedback { margin: 0; font-size: 11.5px; color: var(--tp-ink-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tp-feedback[data-tone="success"] { color: var(--tp-emerald-ink); }
  .tp-feedback[data-tone="error"] { color: var(--tp-rose-ink); }
  .tp-post-links { display: inline-flex; align-items: center; gap: 10px; flex-shrink: 0; }
  .tp-post-link { display: inline-flex; align-items: center; gap: 3px; font-size: 11.5px; font-weight: 600; white-space: nowrap; }

  /* Community Drawer */
  aside.tp-drawer { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 12px 14px 16px; min-width: 0; }
  .tp-drawer-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
  aside h2 { margin: 0; font-size: 13.5px; font-weight: 650; letter-spacing: -0.01em; color: var(--tp-ink); }
  .tp-consensus { display: flex; align-items: center; gap: 8px; margin: 0 0 10px; font-size: 12px; color: var(--tp-ink-secondary); }
  .tp-tier-pill { display: inline-flex; align-items: center; justify-content: center; min-width: 26px; padding: 1px 7px; border-radius: 999px; font-size: 11px; font-weight: 600; background: var(--tp-bg-inset); color: var(--tp-ink-secondary); border: 1px solid var(--tp-border); white-space: nowrap; }
  .tp-tier-pill[data-tier="ready"] { background: var(--tp-accent-soft); color: var(--tp-accent); border-color: transparent; }
  .tp-tier-pill[data-tier="5"] { background: var(--tp-tier-5-bg); color: #FFFFFF; border-color: transparent; }
  .tp-tier-pill[data-tier="4"] { background: var(--tp-tier-4-bg); color: #FFFFFF; border-color: transparent; }
  .tp-tier-pill[data-tier="3"] { background: var(--tp-tier-3-bg); color: #FFFFFF; border-color: transparent; }
  .tp-tier-pill[data-tier="2"] { background: var(--tp-tier-2-bg); color: #FFFFFF; border-color: transparent; }
  .tp-tier-pill[data-tier="1"] { background: var(--tp-tier-1-bg); color: #FFFFFF; border-color: transparent; }

  article.tp-entry { padding: 10px 0; border-bottom: 1px solid var(--tp-border); }
  article.tp-entry:last-of-type { border-bottom: 0; }
  .tp-entry-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 12px; margin-bottom: 4px; }
  .tp-entry-meta a { font-weight: 600; }
  .tp-status-chip { font-size: 11px; color: var(--tp-ink-muted); }
  .tp-entry-body { margin: 3px 0 0; font-size: 12.5px; line-height: 1.58; color: var(--tp-ink); white-space: pre-wrap; overflow-wrap: anywhere; }
  .tp-essay-title { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; font-size: 12.5px; }
  .muted { margin: 0; color: var(--tp-ink-muted); font-size: 12px; line-height: 1.55; }

  /* Mini-Hub / Standalone */
  .tp-hub { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 14px; }
  .tp-hub-capture {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    padding: 10px 12px; border-radius: 10px; background: var(--tp-bg-elevated);
    border: 1px solid var(--tp-border); box-shadow: var(--tp-rim);
  }
  .tp-hub-page { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .tp-hub-page-title { font-size: 12.5px; font-weight: 600; color: var(--tp-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tp-hub-page-host { font-size: 11px; color: var(--tp-ink-muted); font-family: var(--tp-font-mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tp-hub-capture-btn {
    flex-shrink: 0; height: 30px; padding: 0 11px; border: 0; border-radius: 8px;
    background: linear-gradient(135deg, #3B82F6, #2563EB); color: #FFFFFF;
    font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap;
  }
  .tp-hub-capture-btn:hover { filter: brightness(1.08); }

  .tp-hub-nav { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
  .tp-hub-link {
    display: flex; align-items: center; justify-content: center; gap: 5px; height: 36px; padding: 0 8px;
    border-radius: 9px; border: 1px solid var(--tp-border); background: var(--tp-bg-elevated);
    color: var(--tp-ink); font-size: 12.5px; font-weight: 600;
    transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
  }
  .tp-hub-link:hover { border-color: var(--tp-accent); color: var(--tp-accent); background: var(--tp-accent-soft); }

  .tp-hub-section-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .tp-hub-heading { margin: 0; font-size: 12px; font-weight: 650; color: var(--tp-ink-secondary); display: inline-flex; align-items: center; gap: 5px; }
  .tp-recent-list { display: flex; flex-direction: column; }
  .tp-recent-row {
    display: flex; align-items: center; gap: 10px; padding: 8px 2px;
    border-bottom: 1px solid var(--tp-border); color: inherit;
    transition: background 0.15s ease;
  }
  .tp-recent-row:last-child { border-bottom: 0; }
  .tp-recent-row:hover .tp-recent-title { color: var(--tp-accent); }
  .tp-recent-cover {
    width: 34px; height: 51px; flex-shrink: 0; border-radius: 5px; object-fit: cover;
    border: 1px solid var(--tp-border); background: var(--tp-bg-inset);
  }
  .tp-recent-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .tp-recent-title { font-size: 13px; font-weight: 600; color: var(--tp-ink); line-height: 1.3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tp-recent-meta { display: flex; align-items: center; gap: 6px; min-width: 0; }
  .tp-recent-status { font-size: 11.5px; color: var(--tp-ink-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .tp-standalone { padding: 8px 2px 4px; display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
  .tp-standalone-icon { color: var(--tp-accent); }
  .tp-standalone h1 { margin: 0; font-size: 15.5px; font-weight: 700; letter-spacing: -0.015em; color: var(--tp-ink); }
  .tp-standalone p { margin: 0; font-size: 12.5px; line-height: 1.55; color: var(--tp-ink-secondary); }
  .tp-standalone-link {
    display: inline-flex; align-items: center; gap: 6px; margin-top: 2px; padding: 7px 12px;
    border-radius: 8px; border: 1px solid var(--tp-border); background: var(--tp-bg-elevated);
    color: var(--tp-ink); font-size: 12.5px; font-weight: 600;
  }
  .tp-standalone-link:hover { border-color: var(--tp-accent); color: var(--tp-accent); }
  .tp-sites-strip { display: flex; flex-wrap: wrap; gap: 5px; padding-top: 8px; border-top: 1px solid var(--tp-border); }
  .tp-site-pill { padding: 2px 7px; border-radius: 6px; background: var(--tp-bg-inset); border: 1px solid var(--tp-border); font-size: 11px; color: var(--tp-ink-muted); }

  /* Smooth 2-column expansion in wide Side Panel (>= 680px) */
  @container (min-width: 680px) {
    .tp-tabs { display: none; }
    .layout { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr); }
    .layout[data-active-tab] > .tp-form { display: flex; }
    .layout[data-active-tab] > aside.tp-drawer { display: block; border-left: 1px solid var(--tp-border); padding: 14px 18px 18px; }
    .tp-form-scroll { padding: 14px 18px; }
    .tp-footer { padding: 10px 18px; }
    .tp-hero { padding: 14px 18px; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { transition: none !important; }
  }
${POPUP_LINK_STYLES}
${POPUP_RULES_STYLES}
`;
