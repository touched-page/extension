import { extensionBrowser, installBackground } from '../runtime';
export default { main() { installBackground(extensionBrowser()); } };
