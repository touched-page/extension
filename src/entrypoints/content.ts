import { detectActiveDocument, testActiveDocument } from '../content-detector';
import { installPageImageBridge } from '../image-bridge';
import { extensionBrowser } from '../runtime';

export default {
  matches: ['http://*/*', 'https://*/*'],
  main() {
    const api = extensionBrowser();
    // Extension runtime messaging plus top-frame exact-origin image bridge (no storage/DOM writes).
    const messenger = { async sendMessage(message: unknown) {
      const result = await api.runtime.sendMessage(message) as { data?: unknown; error?: string };
      if (result.error) throw new Error('Detection unavailable');
      return result.data;
    } };
    api.runtime.onMessage.addListener((message, _sender, respond) => {
      if (message?.type !== 'DETECT_PAGE' && message?.type !== 'TEST_PAGE') return;
      const detect = message.type === 'TEST_PAGE' ? testActiveDocument : detectActiveDocument;
      void detect(document, messenger).then(respond, () => respond(null));
      return true;
    });
    installPageImageBridge(api);
  },
};
