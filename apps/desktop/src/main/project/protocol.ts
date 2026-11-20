import { net, protocol } from 'electron';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mimeTypeForExtension } from './assets';
import { ASSET_HASH, ASSETS_DIR, WORKSPACE_ID } from './paths';

export const ASSET_SCHEME = 'vedraopus-asset';

/** Must run before the app is ready. */
export const PREVIEW_SCHEME = 'vedraopus-preview';

/**
 * Must run before the app is ready, and only once: Electron accepts a single
 * call, so every custom scheme the app uses is declared here.
 */
export function registerAssetScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: ASSET_SCHEME,
      // corsEnabled: the editor fetches sounds to measure them and draw their waveforms (P6.1).
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        stream: true,
        corsEnabled: true,
      },
    },
    { scheme: PREVIEW_SCHEME, privileges: { standard: true, secure: true } },
  ]);
}

const notFound = () => new Response('Not found', { status: 404 });

/**
 * Serve `vedraopus-asset://<workspaceId>/<hash>` from that workspace's asset
 * folder. The path on disk is assembled only from the two validated parts and
 * a directory listing; nothing else in the URL can influence it.
 */
export function handleAssetRequests(workspacesRoot: string): void {
  protocol.handle(ASSET_SCHEME, async (request) => {
    const url = new URL(request.url);
    const workspaceId = url.hostname;
    const hash = url.pathname.slice(1);
    if (!WORKSPACE_ID.test(workspaceId) || !ASSET_HASH.test(hash)) return notFound();

    const dir = join(workspacesRoot, workspaceId, ASSETS_DIR);
    let fileName: string | undefined;
    try {
      fileName = (await readdir(dir)).find((name) => name.startsWith(`${hash}.`));
    } catch {
      return notFound();
    }
    if (!fileName) return notFound();

    const file = await net.fetch(pathToFileURL(join(dir, fileName)).toString());
    const mimeType = mimeTypeForExtension(fileName.slice(hash.length + 1));
    return new Response(file.body, {
      status: file.status,
      headers: {
        'content-type': mimeType ?? 'application/octet-stream',
        // Content-addressed, so a URL's bytes never change.
        'cache-control': 'public, max-age=31536000, immutable',
        'x-content-type-options': 'nosniff',
        // The editor's page (file:// when built) reads these with fetch. Only the
        // editor's own session serves this scheme, and it could already show them.
        'access-control-allow-origin': '*',
      },
    });
  });
}
