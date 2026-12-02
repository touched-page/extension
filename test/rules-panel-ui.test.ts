// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectPage } from '../src/content-detector';
import { renderPopup } from '../src/popup-ui';
import { createRulePacksStore, type RulePacksState } from '../src/rule-packs-storage';
import { STARTER_RULE_PACK } from '../src/site-rules/index.js';
import { defaultSettings, type StorageAdapter } from '../src/storage';

function memoryAdapter(): StorageAdapter {
  const values: Record<string, unknown> = {};
  return {
    get: vi.fn(async key => ({ [key]: values[key] })),
    set: vi.fn(async items => { Object.assign(values, items); }),
    setAccessLevel: vi.fn(async () => {}),
  };
}

afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

describe('extension rule packs manager UI (站点规则)', () => {
  it('opens on demand, subscribes to starter pack, toggles rules, imports JSON, and tests active page', async () => {
    const store = createRulePacksStore(memoryAdapter());
    const fetcher = vi.fn(async () => new Response(JSON.stringify(STARTER_RULE_PACK), { status: 200 }));
    const onRulesClose = vi.fn();

    const detection = await detectPage({
      url: 'https://letterboxd.com/film/parasite-2019/',
      html: '<h1 class="headline-1"><span class="name">Parasite</span></h1><div class="releaseyear"><a>2019</a></div>',
      declarativeRules: STARTER_RULE_PACK.rules,
    });
    const root = document.createElement('div');
    document.body.append(root);
    const ui = renderPopup(root, {
      detection,
      settings: { ...defaultSettings, hasApiKey: true },
      onRulesClose,
      rulePacks: {
        loadState: () => store.getState(),
        installOfficial: () => store.fetchAndInstallPack('https://touched.page/api/extension/rules/starter.json', fetcher as typeof fetch, { isOfficial: true }),
        installUrl: url => store.fetchAndInstallPack(url, fetcher as typeof fetch),
        importJson: raw => store.importPackJson(raw),
        removePack: id => store.removePack(id),
        toggleRule: (id, enabled) => store.toggleRule(id, enabled),
        testCurrentPage: async () => ({
          detection,
          matchKind: 'declarative',
          matchedRuleId: 'letterboxd-film',
          matchedRuleName: 'Letterboxd Film',
          warnings: [],
        }),
      },
    });

    const shadow = ui.shadowRoot;
    const shell = shadow.querySelector<HTMLElement>('main.tp-shell')!;
    const panel = shadow.querySelector<HTMLElement>('.tp-rules-panel')!;
    expect(panel.hidden).toBe(true);
    expect(shell.dataset.rulesOpen).toBeUndefined();
    expect(shadow.textContent).toContain('Letterboxd');
    const heroBadge = shadow.querySelector<HTMLElement>('.tp-source-row [data-rule-badge="true"]');
    expect(heroBadge).not.toBeNull();
    expect(heroBadge!.textContent).toBe('LB');
    expect(heroBadge!.dataset.badgeIcon).toBe('film');

    shadow.querySelector<HTMLButtonElement>('[data-rules-toggle="true"]')!.click();
    expect(panel.hidden).toBe(false);
    expect(shell.dataset.rulesOpen).toBe('true');

    panel.querySelector<HTMLButtonElement>('[data-subscribe-official="true"]')!.click();
    await vi.waitFor(() => expect(panel.querySelectorAll('[data-rule-toggle]').length).toBe(STARTER_RULE_PACK.rules.length));
    expect(panel.textContent).toContain('Touched Community Starter');
    expect(panel.querySelector<HTMLButtonElement>('[data-subscribe-official="true"]')!.textContent).toBe('更新官方规则包');
    expect(panel.querySelectorAll('.tp-rules-row [data-rule-badge="true"]').length).toBe(STARTER_RULE_PACK.rules.length);

    const toggle = panel.querySelector<HTMLInputElement>('[data-rule-toggle="letterboxd-film"]')!;
    expect(toggle.checked).toBe(true);
    toggle.checked = false;
    toggle.dispatchEvent(new Event('change'));
    await vi.waitFor(async () => expect((await store.getState() as RulePacksState).disabledRuleIds).toContain('letterboxd-film'));

    panel.querySelector<HTMLButtonElement>('[data-test-current-page="true"]')!.click();
    await vi.waitFor(() => expect(panel.querySelector<HTMLElement>('.tp-rules-test-result')!.hidden).toBe(false));
    expect(panel.querySelector('.tp-rules-test-result')!.textContent).toContain('命中规则：Letterboxd Film');
    expect(panel.querySelector('[data-test-field="externalId"]')!.textContent).toBe('parasite-2019');

    panel.querySelector<HTMLButtonElement>('[data-toggle-json-import="true"]')!.click();
    const jsonArea = panel.querySelector<HTMLTextAreaElement>('.tp-rules-json-input')!;
    jsonArea.value = '{"protocol":"wrong/v0"}';
    panel.querySelector<HTMLButtonElement>('[data-submit-json-import="true"]')!.click();
    await vi.waitFor(() => expect(panel.querySelector<HTMLElement>('.tp-status-msg')!.dataset.tone).toBe('error'));

    panel.querySelector<HTMLButtonElement>('.tp-rules-close')!.click();
    expect(panel.hidden).toBe(true);
    expect(onRulesClose).toHaveBeenCalledWith(true);
  });
});
