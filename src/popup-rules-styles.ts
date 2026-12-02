const DARK_RULES_TOKENS = `
  --tp-rules-primary-bg: linear-gradient(135deg, #3B82F6, #2563EB);
  --tp-rules-switch-thumb: #CBD5E1;
`;

const LIGHT_RULES_TOKENS = `
  --tp-rules-primary-bg: linear-gradient(135deg, #2563EB, #1D4ED8);
  --tp-rules-switch-thumb: #64748B;
`;

export const POPUP_RULES_STYLES = `
  :host { ${DARK_RULES_TOKENS} }
  @media (prefers-color-scheme: light) { :host(:not([data-theme="dark"])) { ${LIGHT_RULES_TOKENS} } }
  :host([data-theme="light"]) { ${LIGHT_RULES_TOKENS} }
  :host([data-theme="dark"]) { ${DARK_RULES_TOKENS} }

  /* Keep topbar controls comfortably aligned inside 400px popup width */
  .tp-conn-pill { max-width: 108px; }
  .tp-icon-btn[data-rules-toggle="true"][aria-expanded="true"] {
    border-color: var(--tp-accent); background: var(--tp-accent-soft); color: var(--tp-accent);
  }

  .tp-conn-foot {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding-top: 7px; border-top: 1px solid var(--tp-border);
  }
  .tp-conn-foot-hint {
    font-size: 11.5px; color: var(--tp-ink-muted);
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .tp-conn-rules-btn {
    box-sizing: border-box; flex-shrink: 0;
    display: inline-flex; align-items: center; justify-content: center; gap: 5px;
    height: 28px; padding: 0 9px; border-radius: 7px;
    border: 1px solid var(--tp-border); background: var(--tp-bg-elevated);
    color: var(--tp-ink-secondary); font-size: 12px; font-weight: 550;
    line-height: 1; white-space: nowrap; cursor: pointer;
    transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
  }
  .tp-conn-rules-btn:hover {
    border-color: var(--tp-accent); color: var(--tp-accent); background: var(--tp-accent-soft);
  }

  /* Full-height takeover below sticky topbar when rules manager is open */
  main.tp-shell[data-rules-open="true"] > :not(.tp-topbar):not(.tp-rules-panel) {
    display: none !important;
  }
  .tp-rules-panel {
    flex: 1 1 auto; min-height: 0; overflow-y: auto;
    display: flex; flex-direction: column;
    background: var(--tp-bg);
  }

  .tp-rules-head {
    position: sticky; top: 0; z-index: 6; flex-shrink: 0;
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 9px 14px;
    background: var(--tp-bg-glass);
    backdrop-filter: blur(16px) saturate(160%); -webkit-backdrop-filter: blur(16px) saturate(160%);
    border-bottom: 1px solid var(--tp-border); box-shadow: var(--tp-rim);
  }
  .tp-rules-head-main {
    display: inline-flex; align-items: center; gap: 7px; min-width: 0;
  }
  .tp-rules-head-main svg { flex-shrink: 0; color: var(--tp-accent); }
  .tp-rules-title {
    margin: 0; font-size: 13.5px; font-weight: 700; letter-spacing: -0.01em;
    color: var(--tp-ink); line-height: 1.2; white-space: nowrap;
  }
  .tp-rules-count {
    display: inline-flex; align-items: center; justify-content: center;
    height: 20px; padding: 0 7px; border-radius: 999px;
    background: var(--tp-bg-inset); border: 1px solid var(--tp-border);
    color: var(--tp-ink-muted); font-size: 11px; font-weight: 600;
    line-height: 1; white-space: nowrap;
  }
  .tp-rules-count[data-active="true"] {
    background: var(--tp-accent-soft); border-color: transparent; color: var(--tp-accent);
  }
  .tp-icon-btn.tp-rules-close {
    width: 28px; height: 28px; border-radius: 7px; border-color: transparent;
  }
  .tp-icon-btn.tp-rules-close:hover {
    border-color: var(--tp-border-strong); background: var(--tp-bg-elevated);
  }

  .tp-rules-section {
    padding: 11px 14px; border-bottom: 1px solid var(--tp-border);
    display: flex; flex-direction: column; gap: 8px;
  }
  .tp-rules-section:last-child { border-bottom: 0; padding-bottom: 14px; }
  .tp-rules-section-label {
    margin: 0; font-size: 11.5px; font-weight: 650; color: var(--tp-ink-secondary);
    line-height: 1.3;
  }

  /* Equal-height 32px sibling rows */
  .tp-rules-actions,
  .tp-rules-url-row,
  .tp-rules-json-actions {
    display: flex; align-items: center; gap: 6px;
  }
  .tp-rules-primary-btn,
  .tp-rules-secondary-btn {
    box-sizing: border-box;
    display: inline-flex; align-items: center; justify-content: center; gap: 5px;
    height: 32px; padding: 0 11px; border-radius: 8px;
    font-size: 12px; font-weight: 600; line-height: 1; white-space: nowrap;
    cursor: pointer; transition: filter 0.15s ease, border-color 0.15s ease, background 0.15s ease, color 0.15s ease, opacity 0.15s ease, transform 0.12s ease;
  }
  .tp-rules-primary-btn {
    flex: 1 1 auto; border: 0;
    background: var(--tp-rules-primary-bg); color: #FFFFFF;
    box-shadow: 0 4px 12px -2px var(--tp-accent-glow);
  }
  .tp-rules-primary-btn:hover:not(:disabled) { filter: brightness(1.08); }
  .tp-rules-primary-btn:active:not(:disabled) { transform: scale(0.985); }
  .tp-rules-primary-btn:disabled { opacity: 0.55; cursor: wait; }

  .tp-rules-secondary-btn {
    flex-shrink: 0; border: 1px solid var(--tp-border-strong);
    background: var(--tp-bg-elevated); color: var(--tp-ink); box-shadow: var(--tp-rim);
  }
  .tp-rules-secondary-btn:hover:not(:disabled),
  .tp-rules-secondary-btn[aria-expanded="true"] {
    border-color: var(--tp-accent); color: var(--tp-accent); background: var(--tp-accent-soft);
  }
  .tp-rules-secondary-btn:active:not(:disabled) { transform: scale(0.98); }
  .tp-rules-secondary-btn:disabled { opacity: 0.5; cursor: not-allowed; }

  input.tp-rules-url-input {
    box-sizing: border-box; flex: 1 1 auto; min-width: 0;
    height: 32px; padding: 0 9px; border-radius: 8px;
    font-size: 11.5px; line-height: 1;
  }
  .tp-rules-json-box { display: flex; flex-direction: column; gap: 7px; }
  textarea.tp-rules-json-input {
    min-height: 92px; padding: 8px 10px; border-radius: 8px;
    font-family: var(--tp-font-mono); font-size: 11.5px; line-height: 1.45;
    resize: vertical; background: var(--tp-bg-inset);
  }

  /* Test Current Page Result (recessed surface, zero box-in-box) */
  .tp-rules-test-result {
    padding: 9px 10px; border-radius: 9px;
    background: var(--tp-bg-inset); border: 1px solid var(--tp-border);
    display: flex; flex-direction: column; gap: 7px;
  }
  .tp-rules-test-head {
    display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0;
  }
  .tp-rules-match-badge {
    display: inline-flex; align-items: center; max-width: 100%;
    padding: 2px 8px; border-radius: 999px;
    font-size: 11px; font-weight: 600; line-height: 1.35;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .tp-rules-match-badge[data-match="declarative"] {
    background: var(--tp-emerald-bg); color: var(--tp-emerald-ink);
  }
  .tp-rules-match-badge[data-match="builtin"] {
    background: var(--tp-accent-soft); color: var(--tp-accent);
  }
  .tp-rules-match-badge[data-match="opengraph"],
  .tp-rules-match-badge[data-match="none"] {
    background: var(--tp-bg-elevated); border: 1px solid var(--tp-border); color: var(--tp-ink-secondary);
  }
  .tp-rules-kv {
    display: grid; grid-template-columns: 74px minmax(0, 1fr); gap: 3px 8px;
    margin: 0; font-size: 11.5px; line-height: 1.45;
  }
  .tp-rules-kv dt { margin: 0; color: var(--tp-ink-muted); font-weight: 500; white-space: nowrap; }
  .tp-rules-kv dd {
    margin: 0; color: var(--tp-ink); min-width: 0;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .tp-rules-kv dd.tp-mono { font-family: var(--tp-font-mono); font-size: 11px; }
  .tp-rules-warnings {
    margin: 0; padding: 6px 8px; border-radius: 7px; list-style: none;
    background: var(--tp-amber-bg); color: var(--tp-amber-ink);
    font-size: 11px; line-height: 1.45; display: flex; flex-direction: column; gap: 3px;
  }

  /* Installed Packs & Rules List (hairline-separated) */
  .tp-rules-empty {
    margin: 0; padding: 8px 0 2px;
    font-size: 12px; line-height: 1.55; color: var(--tp-ink-muted);
  }
  .tp-rules-packs { display: flex; flex-direction: column; }
  .tp-rules-pack {
    padding: 10px 0; border-bottom: 1px solid var(--tp-border);
    display: flex; flex-direction: column; gap: 4px;
  }
  .tp-rules-pack:first-child { padding-top: 2px; }
  .tp-rules-pack:last-child { border-bottom: 0; padding-bottom: 0; }
  .tp-rules-pack-head {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
  }
  .tp-rules-pack-meta {
    display: flex; align-items: center; flex-wrap: wrap; gap: 5px;
    flex: 1 1 auto; min-width: 0;
  }
  .tp-rules-pack-name {
    font-size: 12.5px; font-weight: 700; color: var(--tp-ink);
    line-height: 1.3; overflow-wrap: anywhere;
  }
  .tp-rules-pill {
    display: inline-flex; align-items: center; justify-content: center;
    height: 18px; padding: 0 6px; border-radius: 999px;
    font-size: 10.5px; font-weight: 600; line-height: 1; white-space: nowrap;
  }
  .tp-rules-pill.tp-rules-ver {
    font-family: var(--tp-font-mono);
    background: var(--tp-bg-inset); border: 1px solid var(--tp-border); color: var(--tp-ink-secondary);
  }
  .tp-rules-pill[data-origin="official"] { background: var(--tp-accent-soft); color: var(--tp-accent); }
  .tp-rules-pill[data-origin="remote"] { background: var(--tp-emerald-bg); color: var(--tp-emerald-ink); }
  .tp-rules-pill[data-origin="local"] {
    background: var(--tp-bg-inset); border: 1px solid var(--tp-border); color: var(--tp-ink-muted);
  }
  .tp-rules-pack-actions {
    display: inline-flex; align-items: center; gap: 5px; flex-shrink: 0;
  }
  .tp-icon-btn.tp-rules-pack-btn {
    box-sizing: border-box; width: 28px; height: 28px; border-radius: 7px;
  }
  .tp-icon-btn-danger:hover:not(:disabled) {
    background: var(--tp-rose-bg); border-color: var(--tp-rose-ink); color: var(--tp-rose-ink);
  }

  .tp-rules-list { display: flex; flex-direction: column; margin-top: 2px; }
  .tp-rules-row {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    padding: 7px 0; border-top: 1px solid var(--tp-border);
  }
  .tp-rules-row[data-disabled="true"] .tp-rules-row-info { opacity: 0.54; }
  .tp-rules-row-info {
    flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 3px;
    transition: opacity 0.15s ease;
  }
  .tp-rules-row-head { display: flex; align-items: center; gap: 5px; min-width: 0; }
  .tp-rules-row-name {
    font-size: 12px; font-weight: 600; color: var(--tp-ink); line-height: 1.3;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .tp-rules-ns {
    flex-shrink: 0; padding: 1px 5px; border-radius: 5px;
    background: var(--tp-bg-inset); border: 1px solid var(--tp-border);
    font-family: var(--tp-font-mono); font-size: 10px; font-weight: 500;
    color: var(--tp-ink-secondary); line-height: 1.3;
  }
  .tp-rules-cat {
    flex-shrink: 0; font-size: 10.5px; font-weight: 500;
    color: var(--tp-ink-muted); white-space: nowrap;
  }
  .tp-rules-hosts {
    font-family: var(--tp-font-mono); font-size: 10.5px; line-height: 1.3;
    color: var(--tp-ink-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }

  /* Tactile Blue-Glass Toggle Switch (32x18) */
  .tp-switch {
    position: relative; display: inline-flex; align-items: center; flex-shrink: 0;
    width: 32px; height: 18px; cursor: pointer;
  }
  .tp-switch-input {
    position: absolute; inset: 0; width: 100%; height: 100%; margin: 0;
    opacity: 0; cursor: pointer;
  }
  .tp-switch-track {
    position: relative; width: 32px; height: 18px; border-radius: 999px;
    border: 1px solid var(--tp-border-strong); background: var(--tp-bg-inset);
    transition: background 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
  }
  .tp-switch-track::after {
    content: ""; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px;
    border-radius: 999px; background: var(--tp-rules-switch-thumb);
    box-shadow: 0 1px 2px rgba(2, 6, 23, 0.32);
    transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background 0.16s ease;
  }
  .tp-switch-input:checked + .tp-switch-track {
    background: var(--tp-accent-solid); border-color: var(--tp-accent-solid);
    box-shadow: 0 2px 8px -2px var(--tp-accent-glow);
  }
  .tp-switch-input:checked + .tp-switch-track::after {
    transform: translateX(14px); background: #FFFFFF;
  }
  .tp-switch-input:focus-visible + .tp-switch-track {
    outline: 2px solid var(--tp-accent); outline-offset: 2px;
  }
  .tp-switch-input:disabled + .tp-switch-track { opacity: 0.45; cursor: not-allowed; }

  /* Community Rule Store (社区规则商店) */
  .tp-store-head {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
  }
  .tp-store-head-main {
    display: inline-flex; align-items: center; gap: 6px; min-width: 0;
  }
  .tp-store-head-main svg { flex-shrink: 0; color: var(--tp-accent); }
  .tp-store-fallback-pill {
    background: var(--tp-amber-bg); color: var(--tp-amber-ink);
  }
  .tp-store-list { display: flex; flex-direction: column; }
  .tp-store-state {
    margin: 0; padding: 4px 0; font-size: 11.5px; line-height: 1.5; color: var(--tp-ink-muted);
  }
  .tp-store-error-row {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
  }
  .tp-store-item {
    padding: 9px 0; border-top: 1px solid var(--tp-border);
    display: flex; flex-direction: column; gap: 4px;
  }
  .tp-store-item:first-child { border-top: 0; padding-top: 2px; }
  .tp-store-item:last-child { padding-bottom: 0; }
  .tp-store-item-head {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
  }
  .tp-store-item-title {
    display: flex; align-items: center; flex-wrap: wrap; gap: 5px;
    flex: 1 1 auto; min-width: 0;
  }
  .tp-store-name {
    font-size: 12.5px; font-weight: 700; color: var(--tp-ink);
    line-height: 1.3; overflow-wrap: anywhere;
  }
  .tp-store-item-actions {
    display: inline-flex; align-items: center; gap: 5px; flex-shrink: 0;
  }
  .tp-icon-btn.tp-store-repo-link {
    box-sizing: border-box; width: 28px; height: 28px; border-radius: 7px;
    text-decoration: none;
  }
  .tp-store-btn {
    box-sizing: border-box; flex-shrink: 0;
    display: inline-flex; align-items: center; justify-content: center; gap: 4px;
    height: 28px; padding: 0 9px; border-radius: 7px;
    font-size: 11.5px; font-weight: 600; line-height: 1; white-space: nowrap;
    cursor: pointer; border: 1px solid var(--tp-border-strong);
    background: var(--tp-bg-elevated); color: var(--tp-ink); box-shadow: var(--tp-rim);
    transition: filter 0.15s ease, border-color 0.15s ease, background 0.15s ease, color 0.15s ease, opacity 0.15s ease;
  }
  .tp-store-btn[data-state="install"] {
    border-color: transparent; background: var(--tp-rules-primary-bg); color: #FFFFFF;
    box-shadow: 0 3px 10px -2px var(--tp-accent-glow);
  }
  .tp-store-btn[data-state="install"]:hover:not(:disabled) { filter: brightness(1.08); }
  .tp-store-btn[data-state="update"] {
    border-color: var(--tp-accent); background: var(--tp-accent-soft); color: var(--tp-accent);
  }
  .tp-store-btn[data-state="update"]:hover:not(:disabled) {
    background: var(--tp-accent-solid); border-color: var(--tp-accent-solid); color: #FFFFFF;
  }
  .tp-store-btn[data-state="installed"] {
    border-color: transparent; background: var(--tp-emerald-bg); color: var(--tp-emerald-ink);
    box-shadow: none; cursor: default; opacity: 0.92;
  }
  .tp-store-btn:disabled:not([data-state="installed"]) { opacity: 0.52; cursor: not-allowed; }
  .tp-store-desc {
    margin: 0; font-size: 11.5px; line-height: 1.45; color: var(--tp-ink-secondary);
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .tp-store-sites {
    margin: 0; font-size: 11px; line-height: 1.35; color: var(--tp-ink-muted);
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .tp-store-meta {
    margin: 0; font-family: var(--tp-font-mono); font-size: 10.5px; line-height: 1.3;
    color: var(--tp-ink-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }

  /* Declarative Safe Circular Site Rule Badge (touched.page/site-rules/v1) */
  .tp-rule-badge {
    box-sizing: border-box; flex-shrink: 0;
    display: inline-flex; align-items: center; justify-content: center;
    width: 20px; height: 20px; border-radius: 999px;
    font-family: var(--tp-font-sans); font-size: 9px; font-weight: 800;
    letter-spacing: -0.03em; line-height: 1; user-select: none;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.16);
  }
  .tp-rule-badge[data-badge-len="3"] { font-size: 7.5px; letter-spacing: -0.05em; }
  .tp-rule-badge[data-badge-size="md"] { width: 24px; height: 24px; font-size: 10px; }
  .tp-rules-test-head { justify-content: flex-start; }
`;
