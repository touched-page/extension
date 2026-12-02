// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { defaultSettings, detectPage, renderPopup, type ConnectionStatus } from '../src';

describe('Wave A Commit 2 — Extension defaultVisibility public & account defaultWorkVisibility sync', () => {
  it('defaults to public in storage and respects server account defaultWorkVisibility unless overridden locally', async () => {
    expect(defaultSettings.defaultVisibility).toBe('public');
    const detection = await detectPage({
      url: 'https://store.steampowered.com/app/632470/',
      html: '<div class="apphub_AppName">Disco Elysium</div>',
    });

    const baseConn: ConnectionStatus = {
      ok: true,
      serverUrl: 'https://touched.page',
      worksCount: 1,
      user: { id: 'u1', handle: 'lin', displayName: 'Lin', canPublishPublicly: true, defaultWorkVisibility: 'private' },
    };

    // 1. Account defaultWorkVisibility=private overrides default public when not locally overridden
    const r1 = document.createElement('div');
    document.body.append(r1);
    const ui1 = renderPopup(r1, {
      detection,
      settings: { ...defaultSettings, hasApiKey: true },
      connection: baseConn,
    });
    const box1 = ui1.shadowRoot.querySelector<HTMLInputElement>('.tp-toggles .tp-check input[type="checkbox"]')!;
    expect(box1.checked).toBe(false);
    expect(box1.parentElement?.textContent).toBe('私密');
    ui1.destroy();

    // 2. Local override takes precedence over account defaultWorkVisibility
    const r2 = document.createElement('div');
    document.body.append(r2);
    const ui2 = renderPopup(r2, {
      detection,
      settings: { ...defaultSettings, hasApiKey: true, defaultVisibility: 'public', defaultVisibilityOverridden: true },
      connection: baseConn,
    });
    const box2 = ui2.shadowRoot.querySelector<HTMLInputElement>('.tp-toggles .tp-check input[type="checkbox"]')!;
    expect(box2.checked).toBe(true);
    expect(box2.parentElement?.textContent).toBe('公开');
    ui2.destroy();
  });
});
