import { parseHTML } from 'linkedom';

export const workCardAttributes = ['work-url', 'work-title', 'cover-url', 'category', 'rating', 'status', 'note', 'discuss-url', 'work-id', 'source-ref-id', 'namespace', 'external-id', 'work-sources'] as const;
export type ParsedWorkCard = Partial<Record<typeof workCardAttributes[number], string>>;

/** HTML custom elements also remain literal HTML inside Markdown RSS content.
 * Values are intentionally lossless strings; syncers validate ratings/status separately.
 * No component code or scripts are executed.
 */
export function parseWorkCards(content: string): ParsedWorkCard[] {
  const { document } = parseHTML(content);
  return [...document.querySelectorAll('touched-work-card')].map((node) => {
    const attributes: ParsedWorkCard = {};
    for (const name of workCardAttributes) {
      if (node.hasAttribute(name)) attributes[name] = node.getAttribute(name)!;
    }
    return attributes;
  });
}
export const extractWorkCards = parseWorkCards;
