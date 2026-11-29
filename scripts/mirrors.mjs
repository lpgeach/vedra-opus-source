/**
 * The Document Foundation's mirrors (alpha 8): download.documentfoundation.org sends each request
 * to a mirror near the asker, and a mirror can keep serving a different file (alpha 8's CI run
 * got the same wrong copy twice for the Intel Mac). Each file has a Metalink, `<file>.meta4`,
 * listing its mirrors in order; when a copy's checksum is wrong, the next one is tried.
 */

/** The mirror addresses in a Metalink document, in its order of priority. */
export function mirrorsIn(meta4) {
  const urls = [];
  for (const match of meta4.matchAll(/<url\b([^>]*)>([^<]+)<\/url>/g)) {
    const url = match[2].trim();
    // The first <url> of a Metalink names the publisher, not a file.
    if (!/^https:\/\/.+\/[^/]+\.[a-z0-9.]+$/i.test(url)) continue;
    const priority = Number(/priority="(\d+)"/.exec(match[1])?.[1] ?? 1000);
    urls.push({ url, priority });
  }
  return urls.sort((a, b) => a.priority - b.priority).map((each) => each.url);
}

/**
 * Where to download `url` from, in the order to try: the address itself, then its mirrors (up to
 * `count` in all). A file that is not on a Document Foundation server has only its own address.
 */
export async function downloadAddresses(url, count = 6) {
  if (!url.startsWith('https://download.documentfoundation.org/')) return [url];
  try {
    const response = await fetch(`${url}.meta4`);
    if (!response.ok) return [url];
    const mirrors = mirrorsIn(await response.text()).filter((each) => each !== url);
    return [url, ...mirrors].slice(0, count);
  } catch {
    return [url];
  }
}
