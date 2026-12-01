const DARK_LINK_TOKENS = `
  --tp-info-bg: rgba(56, 189, 248, 0.13);
  --tp-info-border: rgba(96, 165, 250, 0.30);
  --tp-info-ink: #BAE6FD;
  --tp-info-icon: #38BDF8;
  --tp-link-btn-border: rgba(96, 165, 250, 0.34);
`;

const LIGHT_LINK_TOKENS = `
  --tp-info-bg: rgba(37, 99, 235, 0.08);
  --tp-info-border: rgba(37, 99, 235, 0.24);
  --tp-info-ink: #1E3A8A;
  --tp-info-icon: #2563EB;
  --tp-link-btn-border: rgba(37, 99, 235, 0.28);
`;

export const POPUP_LINK_STYLES = `
  :host { ${DARK_LINK_TOKENS} }
  @media (prefers-color-scheme: light) { :host(:not([data-theme="dark"])) { ${LIGHT_LINK_TOKENS} } }
  :host([data-theme="light"]) { ${LIGHT_LINK_TOKENS} }
  :host([data-theme="dark"]) { ${DARK_LINK_TOKENS} }

  .tp-feedback[data-tone="info"] { color: var(--tp-info-icon); }

  /* Link Existing Work Panel (hairline-separated, zero box-in-box nesting) */
  .tp-link-panel {
    display: flex; flex-direction: column; gap: 7px;
    padding-bottom: 10px; border-bottom: 1px solid var(--tp-border);
  }
  .tp-link-trigger {
    width: 100%; height: 32px; padding: 0 10px;
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    border-radius: 8px; border: 1px solid var(--tp-border);
    background: var(--tp-bg-elevated); box-shadow: var(--tp-rim);
    color: var(--tp-ink-secondary); font-size: 12px; font-weight: 550; cursor: pointer;
    transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
  }
  .tp-link-trigger:hover {
    border-color: var(--tp-border-strong); color: var(--tp-ink);
  }
  .tp-link-trigger[aria-expanded="true"] {
    border-color: var(--tp-accent); background: var(--tp-accent-soft); color: var(--tp-accent);
  }
  .tp-link-trigger-main {
    display: inline-flex; align-items: center; gap: 6px; min-width: 0;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .tp-link-trigger-main svg { flex-shrink: 0; color: var(--tp-accent); }
  .tp-link-count {
    flex-shrink: 0; padding: 1px 6px; border-radius: 999px;
    background: var(--tp-bg-inset); border: 1px solid var(--tp-border);
    font-size: 10.5px; font-weight: 600; color: var(--tp-ink-muted);
  }
  .tp-link-trigger[aria-expanded="true"] .tp-link-count {
    background: var(--tp-accent-solid); border-color: transparent; color: #FFFFFF;
  }

  .tp-link-picker { display: flex; flex-direction: column; gap: 6px; }
  .tp-link-search-wrap { position: relative; display: flex; align-items: center; }
  .tp-link-search-icon {
    position: absolute; left: 9px; pointer-events: none;
    color: var(--tp-ink-muted); display: inline-flex; align-items: center;
  }
  input.tp-link-search-input {
    height: 30px; padding: 5px 9px 5px 28px; font-size: 12px; border-radius: 8px;
  }
  input.tp-link-search-input:focus-visible {
    box-shadow: 0 0 0 2px var(--tp-accent-soft);
  }

  .tp-link-results {
    max-height: 212px; overflow-y: auto; display: flex; flex-direction: column;
  }
  .tp-link-row {
    display: flex; align-items: center; gap: 8px; padding: 6px 6px;
    border-bottom: 1px solid var(--tp-border);
    transition: background 0.14s ease;
  }
  .tp-link-row:last-of-type { border-bottom: 0; }
  .tp-link-row:hover { background: var(--tp-accent-soft); border-radius: 6px; }

  .tp-link-cover {
    width: 24px; height: 36px; flex-shrink: 0; border-radius: 4px; object-fit: cover;
    border: 1px solid var(--tp-border); background: var(--tp-bg-inset);
  }
  .tp-link-meta {
    flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px;
  }
  .tp-link-title {
    font-size: 12.5px; font-weight: 600; color: var(--tp-ink); line-height: 1.28;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .tp-link-sub { display: flex; align-items: center; gap: 5px; min-width: 0; }
  .tp-tier-pill.tp-link-tier {
    padding: 0 6px; font-size: 10.5px; line-height: 1.5; flex-shrink: 0;
  }
  .tp-link-status {
    font-size: 11px; color: var(--tp-ink-muted);
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }

  .tp-link-bind-btn {
    flex-shrink: 0; height: 26px; padding: 0 10px; border-radius: 7px;
    border: 1px solid var(--tp-link-btn-border); background: var(--tp-accent-soft);
    color: var(--tp-accent); font-size: 11.5px; font-weight: 600;
    cursor: pointer; white-space: nowrap;
    transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease, box-shadow 0.14s ease, opacity 0.14s ease;
  }
  .tp-link-bind-btn:hover:not(:disabled) {
    background: var(--tp-accent-solid); border-color: var(--tp-accent-solid);
    color: #FFFFFF; box-shadow: 0 3px 10px -2px var(--tp-accent-glow);
  }
  .tp-link-bind-btn:active:not(:disabled) { transform: scale(0.97); }
  .tp-link-bind-btn:disabled { opacity: 0.55; cursor: wait; }

  .tp-link-empty {
    margin: 0; padding: 12px 4px; text-align: center;
    font-size: 12px; color: var(--tp-ink-muted);
  }
  .tp-link-more-hint {
    margin: 2px 0 0; padding: 5px 4px 2px; border-top: 1px solid var(--tp-border);
    font-size: 11px; color: var(--tp-ink-muted); text-align: center;
  }

  .tp-link-notice {
    margin: 0; padding: 7px 10px; border-radius: 8px;
    font-size: 12px; line-height: 1.45;
    display: flex; align-items: flex-start; gap: 7px;
  }
  .tp-link-notice svg { flex-shrink: 0; margin-top: 2px; }
  .tp-link-notice[data-tone="info"] {
    background: var(--tp-info-bg); border: 1px solid var(--tp-info-border);
    color: var(--tp-info-ink);
  }
  .tp-link-notice[data-tone="info"] svg { color: var(--tp-info-icon); }

  .tp-note-count {
    font-family: var(--tp-font-mono); font-size: 11px; font-weight: 500;
    color: var(--tp-ink-muted); font-variant-numeric: tabular-nums;
  }
  .tp-note-count[data-quote-over="true"] { color: var(--tp-amber-ink); font-weight: 600; }
  .tp-note-count[data-over="true"] { color: var(--tp-rose-ink); font-weight: 700; }
  .tp-note-hint {
    margin: 0; font-size: 11px; line-height: 1.45; color: var(--tp-amber-ink);
  }
`;
