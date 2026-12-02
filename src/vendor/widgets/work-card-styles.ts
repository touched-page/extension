export const WORK_CARD_STYLES = `
  :host {
    all: initial;
    --tp-bg: #17171C;
    --tp-bg-elevated: #121216;
    --tp-bg-inset: #1A1A20;
    --tp-ink: #F4F4F5;
    --tp-ink-secondary: #A1A1AA;
    --tp-ink-muted: #787882;
    --tp-accent: #60A5FA;
    --tp-accent-hover: #93C5FD;
    --tp-accent-soft: rgba(96, 165, 250, 0.12);
    --tp-amber: #FBBF24;
    --tp-amber-soft: rgba(245, 158, 11, 0.18);
    --tp-star-empty: #3F3F46;
    --tp-border: rgba(255, 255, 255, 0.085);
    --tp-border-strong: rgba(255, 255, 255, 0.14);
    --tp-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.075), 0 14px 36px rgba(0, 0, 0, 0.48);
    --tp-font-sans: "Inter", "PingFang SC", "PingFang TC", "Hiragino Sans", "Pretendard", "Noto Sans SC", "Noto Sans TC", "Noto Sans JP", "Noto Sans KR", sans-serif;
    --tp-font-serif: "Noto Serif SC", "Source Han Serif SC", "Songti SC", Georgia, serif;
    --tp-font-mono: "JetBrains Mono", "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
    --tp-tier-5-bg: linear-gradient(135deg, #E11D48, #BE123C); --tp-tier-5-badge-bg: rgba(239, 68, 68, 0.18); --tp-tier-5-badge-ink: #FCA5A5; --tp-tier-5-badge-border: rgba(248, 113, 113, 0.34);
    --tp-tier-4-bg: linear-gradient(135deg, #D97706, #B45309); --tp-tier-4-badge-bg: rgba(245, 158, 11, 0.18); --tp-tier-4-badge-ink: #FCD34D; --tp-tier-4-badge-border: rgba(251, 191, 36, 0.32);
    --tp-tier-3-bg: linear-gradient(135deg, #059669, #047857); --tp-tier-3-badge-bg: rgba(16, 185, 129, 0.16); --tp-tier-3-badge-ink: #6EE7B7; --tp-tier-3-badge-border: rgba(52, 211, 153, 0.30);
    --tp-tier-2-bg: linear-gradient(135deg, #52525B, #3F3F46); --tp-tier-2-badge-bg: rgba(148, 163, 184, 0.16); --tp-tier-2-badge-ink: #CBD5E1; --tp-tier-2-badge-border: rgba(148, 163, 184, 0.30);
    --tp-tier-1-bg: linear-gradient(135deg, #9F1239, #881337); --tp-tier-1-badge-bg: rgba(244, 63, 94, 0.16); --tp-tier-1-badge-ink: #FDA4AF; --tp-tier-1-badge-border: rgba(251, 113, 133, 0.30);

    display: block !important;
    padding: 0 !important;
    border: 0 !important;
    background: transparent !important;
    box-shadow: none !important;
    box-sizing: border-box !important;
    font-family: var(--tp-font-sans) !important;
    font-size: 16px !important;
    font-style: normal !important;
    font-weight: 400 !important;
    line-height: 1.6 !important;
    text-align: left !important;
    text-indent: 0 !important;
    letter-spacing: normal !important;
    word-spacing: normal !important;
    text-transform: none !important;
    text-shadow: none !important;
    white-space: normal !important;
    color: var(--tp-ink);
    margin: 16px 0;
    color-scheme: dark;
  }

  :host([theme="light"]), :host([data-resolved-theme="light"]) {
    --tp-bg: #FFFFFF;
    --tp-bg-elevated: #F8FAFC;
    --tp-bg-inset: rgba(15, 23, 42, 0.04);
    --tp-ink: #0F172A;
    --tp-ink-secondary: #475569;
    --tp-ink-muted: #64748B;
    --tp-accent: #4F46E5;
    --tp-accent-hover: #4338CA;
    --tp-accent-soft: rgba(79, 70, 229, 0.10);
    --tp-amber: #B45309;
    --tp-amber-soft: rgba(245, 158, 11, 0.12);
    --tp-star-empty: #CBD5E1;
    --tp-border: rgba(15, 23, 42, 0.09);
    --tp-border-strong: rgba(15, 23, 42, 0.18);
    --tp-shadow: 0 14px 32px -8px rgba(15, 23, 42, 0.12);
    --tp-tier-2-bg: linear-gradient(135deg, #475569, #334155);
    --tp-tier-5-badge-bg: var(--tp-tier-5-bg); --tp-tier-5-badge-ink: #FFFFFF; --tp-tier-5-badge-border: rgba(255, 255, 255, 0.22); --tp-tier-4-badge-bg: var(--tp-tier-4-bg); --tp-tier-4-badge-ink: #FFFFFF; --tp-tier-4-badge-border: rgba(255, 255, 255, 0.22); --tp-tier-3-badge-bg: var(--tp-tier-3-bg); --tp-tier-3-badge-ink: #FFFFFF; --tp-tier-3-badge-border: rgba(255, 255, 255, 0.22); --tp-tier-2-badge-bg: var(--tp-tier-2-bg); --tp-tier-2-badge-ink: #FFFFFF; --tp-tier-2-badge-border: rgba(255, 255, 255, 0.22); --tp-tier-1-badge-bg: var(--tp-tier-1-bg); --tp-tier-1-badge-ink: #FFFFFF; --tp-tier-1-badge-border: rgba(255, 255, 255, 0.22);
    color-scheme: only light;
  }

  @media (prefers-color-scheme: light) {
    :host(:not([theme="dark"]):not([data-resolved-theme="dark"])) {
      --tp-bg: #FFFFFF;
      --tp-bg-elevated: #F8FAFC;
      --tp-bg-inset: rgba(15, 23, 42, 0.04);
      --tp-ink: #0F172A;
      --tp-ink-secondary: #475569;
      --tp-ink-muted: #64748B;
      --tp-accent: #4F46E5;
      --tp-accent-hover: #4338CA;
      --tp-accent-soft: rgba(79, 70, 229, 0.10);
      --tp-amber: #B45309;
      --tp-amber-soft: rgba(245, 158, 11, 0.12);
      --tp-star-empty: #CBD5E1;
      --tp-border: rgba(15, 23, 42, 0.09);
      --tp-border-strong: rgba(15, 23, 42, 0.18);
      --tp-shadow: 0 14px 32px -8px rgba(15, 23, 42, 0.12);
      --tp-tier-2-bg: linear-gradient(135deg, #475569, #334155);
      --tp-tier-5-badge-bg: var(--tp-tier-5-bg); --tp-tier-5-badge-ink: #FFFFFF; --tp-tier-5-badge-border: rgba(255, 255, 255, 0.22); --tp-tier-4-badge-bg: var(--tp-tier-4-bg); --tp-tier-4-badge-ink: #FFFFFF; --tp-tier-4-badge-border: rgba(255, 255, 255, 0.22); --tp-tier-3-badge-bg: var(--tp-tier-3-bg); --tp-tier-3-badge-ink: #FFFFFF; --tp-tier-3-badge-border: rgba(255, 255, 255, 0.22); --tp-tier-2-badge-bg: var(--tp-tier-2-bg); --tp-tier-2-badge-ink: #FFFFFF; --tp-tier-2-badge-border: rgba(255, 255, 255, 0.22); --tp-tier-1-badge-bg: var(--tp-tier-1-bg); --tp-tier-1-badge-ink: #FFFFFF; --tp-tier-1-badge-border: rgba(255, 255, 255, 0.22);
      color-scheme: only light;
    }
  }

  *, *::before, *::after {
    box-sizing: border-box;
  }

  :host(:lang(ko)) { word-break: keep-all; }
  :host(:lang(zh)), :host(:lang(ja)) { line-break: strict; }

  .work-card {
    --tp-card-serif: "Noto Serif SC", "Source Han Serif SC", "Songti SC", Georgia, serif;
    font-family: var(--tp-font-sans);
    font-size: 16px;
    line-height: 1.6;
    text-align: left;
    text-indent: 0;
    letter-spacing: normal;
    font-style: normal;
    font-weight: 400;
    position: relative;
    display: flex;
    gap: 18px;
    padding: 18px 20px;
    background: linear-gradient(165deg, var(--tp-bg) 0%, var(--tp-bg-elevated) 100%);
    border: 1px solid var(--tp-border);
    border-radius: 16px;
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    box-shadow: var(--tp-shadow);
    transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
    overflow: hidden;
  }

  .work-card:hover {
    border-color: var(--tp-border-strong);
    transform: translateY(-2px);
  }

  .cover-column {
    flex-shrink: 0;
    width: 88px;
  }

  .cover-wrapper {
    position: relative;
    width: 88px;
    aspect-ratio: 2 / 3;
    border-radius: 8px;
    overflow: hidden;
    background: var(--tp-bg-inset);
    border: 1px solid var(--tp-border);
    box-shadow: 0 8px 16px rgba(0, 0, 0, 0.24);
  }

  .cover-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .cover-placeholder {
    width: 100%;
    height: 100%;
    padding: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(145deg, #475569, #0F172A);
    color: #FFFFFF;
  }

  .cover-placeholder--book {
    background: radial-gradient(circle at 15% 10%, #A78BFA, transparent 65%), linear-gradient(145deg, #4F46E5, #312E81);
  }

  .cover-placeholder--screen {
    background: radial-gradient(circle at 95% 0%, #FBBF24, transparent 65%), linear-gradient(145deg, #BE123C, #450A0A);
  }

  .cover-placeholder--game {
    background: radial-gradient(circle at 5% 0%, #34D399, transparent 65%), linear-gradient(145deg, #047857, #312E81);
  }

  .cover-placeholder--audio {
    background: radial-gradient(circle at 10% 0%, #F0ABFC, transparent 65%), linear-gradient(145deg, #C026D3, #4C1D95);
  }

  .bookplate-frame {
    width: 100%;
    height: 100%;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 7px;
    background: rgba(15, 23, 42, 0.14);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    padding: 6px 4px;
    text-align: center;
  }

  .bookplate-Latin {
    font-family: var(--tp-font-sans);
    font-size: 8px;
    letter-spacing: 0.12em;
    color: rgba(255, 255, 255, 0.8);
    text-transform: uppercase;
  }

  .bookplate-monogram {
    font-family: var(--tp-font-sans);
    font-size: 26px;
    font-weight: 700;
    line-height: 1.1;
    color: #FFFFFF;
    text-shadow: 0 2px 12px rgba(0, 0, 0, 0.25);
  }

  .bookplate-icon {
    width: 16px;
    height: 16px;
    color: #FFFFFF;
    opacity: 0.85;
  }

  .bookplate-caption {
    font-family: var(--tp-font-sans);
    font-size: 7px;
    letter-spacing: 0.08em;
    color: rgba(255, 255, 255, 0.8);
  }

  .content-column {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 6px;
  }

  .header-group {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .meta-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 7.2px;
  }

  .category-badge,
  .status-badge,
  .system-list,
  .rating-score {
    height: 22px;
    padding: 0 8px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
    display: inline-flex;
    align-items: center;
  }

  .status-badge {
    letter-spacing: 0.02em;
    background: var(--tp-accent-soft);
    color: var(--tp-accent);
    border: 1px solid var(--tp-border-strong);
  }

  .status-badge[data-status="doing"] {
    background: var(--tp-amber-soft);
    color: var(--tp-amber);
    border-color: var(--tp-border-strong);
  }

  .status-badge[data-status="wish"] {
    background: var(--tp-bg-inset);
    color: var(--tp-ink-secondary);
    border-color: var(--tp-border-strong);
  }

  .status-badge[data-status="on_hold"],
  .status-badge[data-status="dropped"] {
    background: var(--tp-bg-inset);
    color: var(--tp-ink-muted);
    border-color: var(--tp-border);
  }

  .category-badge {
    color: var(--tp-ink-secondary);
    background: var(--tp-bg-inset);
    border: 1px solid var(--tp-border);
  }

  .system-list {
    margin-left: auto;
    letter-spacing: 0.02em;
    color: var(--tp-ink-secondary);
    background: var(--tp-bg-inset);
    border: 1px solid var(--tp-border-strong);
  }

  .part-context {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 1.6px 8px;
    border-radius: 4px;
    font-size: 11.5px;
    font-family: var(--tp-font-mono);
    color: var(--tp-ink-secondary);
    background: var(--tp-bg-inset);
    border: 1px solid var(--tp-border-strong);
  }

  .rating {
    display: inline-flex;
    align-items: center;
    gap: 5.6px;
    margin-left: auto;
    font-size: 13.6px;
  }

  .rating-stars {
    display: inline-flex;
    letter-spacing: 0.04em;
    line-height: 1;
  }

  .star-filled {
    color: var(--tp-amber);
  }

  .star-empty {
    color: var(--tp-star-empty);
  }

  .rating-score {
    justify-content: center;
    min-width: 28px;
    font-weight: 700;
    white-space: nowrap;
    font-family: var(--tp-font-sans);
    letter-spacing: 0.02em;
    background: var(--tp-amber-soft);
    color: var(--tp-amber);
    border: 1px solid rgba(251, 191, 36, 0.32);
  }
  .rating-score[data-tier="5"] { background: var(--tp-tier-5-badge-bg); color: var(--tp-tier-5-badge-ink); border-color: var(--tp-tier-5-badge-border); }
  .rating-score[data-tier="4"] { background: var(--tp-tier-4-badge-bg); color: var(--tp-tier-4-badge-ink); border-color: var(--tp-tier-4-badge-border); }
  .rating-score[data-tier="3"] { background: var(--tp-tier-3-badge-bg); color: var(--tp-tier-3-badge-ink); border-color: var(--tp-tier-3-badge-border); }
  .rating-score[data-tier="2"] { background: var(--tp-tier-2-badge-bg); color: var(--tp-tier-2-badge-ink); border-color: var(--tp-tier-2-badge-border); }
  .rating-score[data-tier="1"] { background: var(--tp-tier-1-badge-bg); color: var(--tp-tier-1-badge-ink); border-color: var(--tp-tier-1-badge-border); }

  .work-title {
    margin: 2px 0 0;
    font-family: var(--tp-font-sans);
    font-size: 16.5px;
    font-weight: 700;
    line-height: 1.35;
    color: var(--tp-ink);
  }

  .work-title-link {
    color: inherit;
    text-decoration: none;
    border-bottom: 1px solid transparent;
    transition: color 0.15s ease, border-color 0.15s ease;
  }

  .work-title-link:hover {
    color: var(--tp-accent);
    border-bottom-color: var(--tp-accent);
  }

  .work-note {
    position: relative;
    margin: 6px 0 2px;
    padding: 2px 0 2px 22px;
    background: transparent;
    border: 0;
    border-radius: 0;
    font-family: var(--tp-card-serif, var(--tp-font-serif, "Noto Serif SC", "Source Han Serif SC", "Songti SC", Georgia, serif));
    font-size: 14.5px;
    font-weight: 500;
    line-height: 1.68;
    letter-spacing: 0.01em;
    color: var(--tp-ink);
  }

  .work-note::before {
    content: "“";
    position: absolute;
    top: -1px;
    left: 0;
    font-family: Georgia, "Times New Roman", serif;
    font-size: 28px;
    line-height: 1;
    color: var(--tp-accent);
    opacity: 0.52;
    pointer-events: none;
  }

  .footer-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: auto;
    padding-top: 8px;
    border-top: 1px solid var(--tp-border);
    font-size: 12.2px;
    color: var(--tp-ink-muted);
  }

  .source-list {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    min-width: 0;
  }
  .source-prefix { color: var(--tp-ink-muted); }
  .source-sep { opacity: 0.65; user-select: none; }
  .source-more { font-family: var(--tp-font-mono); font-size: 11px; color: var(--tp-ink-muted); }

  .source-link {
    color: var(--tp-ink-muted);
    text-decoration: none;
    transition: color 0.15s ease;
  }

  .source-link:hover {
    color: var(--tp-ink-secondary);
    text-decoration: underline;
  }

  .discuss-link {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-weight: 500;
    color: var(--tp-accent);
    text-decoration: none;
    transition: color 0.15s ease;
  }

  .discuss-link:hover {
    color: var(--tp-accent-hover);
    text-decoration: underline;
  }

  .brand-stamp {
    margin-left: auto;
    font-family: var(--tp-font-mono);
    font-size: 11.2px;
    color: var(--tp-ink-muted);
    opacity: 0.75;
  }

  a:focus-visible {
    outline: 2px solid var(--tp-accent);
    outline-offset: 3px;
    border-radius: 3px;
  }

  @media (prefers-reduced-motion: reduce) {
    .work-card, a {
      transition: none;
    }
    .work-card:hover {
      transform: none;
    }
  }

  @media (max-width: 480px) {
    .work-card {
      padding: 14.4px;
      gap: 13.6px;
    }
    .cover-column,
    .cover-wrapper {
      width: 68px;
    }
    .cover-wrapper {
      aspect-ratio: 2 / 3;
    }
    .rating,
    .system-list {
      margin-left: 0;
    }
  }
`;
