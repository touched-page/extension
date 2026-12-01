import { generateManifest } from './src/manifest';

// WXT owns generated asset names/entrypoint declarations. Keep shared metadata
// while allowing its browser-specific runner to generate the actual paths.
export default {
  srcDir: 'src',
  manifest: ({ browser }: { browser: string }) => {
    const {
      manifest_version: _manifestVersion,
      background: _background,
      content_scripts: _content,
      action,
      ...metadata
    } = generateManifest(browser === 'firefox' ? 'firefox' : 'chrome');
    return {
      ...metadata,
      action: { default_icon: action.default_icon },
    };
  },
};
