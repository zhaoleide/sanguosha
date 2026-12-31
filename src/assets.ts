// The Pages build keeps relative URLs. Both single-file builds store the
// bytes in inert script tags, and decode a resource only on first use.
// Keep logical paths in the catalog: rigs and layers derive from them.
const urls = new Map<string, string>();
export function embeddedAsset(path: string): string {
  if (!path.startsWith('./')) return path;
  const cached = urls.get(path);
  if (cached) return cached;
  const node = document.getElementById(path);
  if (!(node instanceof HTMLScriptElement)) throw new Error('Missing embedded asset ' + path);
  const raw = atob(node.textContent!);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: node.type }));
  urls.set(path, url);
  node.remove();
  return url;
}

export const assetUrl = import.meta.env.MODE === 'offline' ? embeddedAsset : (path: string) => path;
