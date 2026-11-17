/** Text for an XML attribute or element. */
export const escapeXml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

/** An XML id: letters, digits, `-`, `_` and `.`, starting with a letter. */
export const xmlId = (text: string) => `eloquent-${text.replace(/[^A-Za-z0-9_.-]/g, '-')}`;
