import type { HeroId } from '../engine/types';
import type { Artwork } from './catalog';

export type LocalArt = Partial<Record<HeroId, Artwork>>;

// Each hero has a single optional, browser-local slot. Store image data outside
// localStorage so large portraits never compete with the game's preferences.
export function artStore(change?: { hero: HeroId; art?: Artwork }): Promise<LocalArt> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('yunque.art', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('portraits', { keyPath: 'hero' });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('portraits', change ? 'readwrite' : 'readonly');
      const store = tx.objectStore('portraits');
      if (change) {
        if (change.art) store.put(change);
        else store.delete(change.hero);
      }
      const rows = store.getAll();
      tx.oncomplete = () => resolve(Object.fromEntries(rows.result.map(row => [row.hero, row.art])));
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}

export async function decodeArtwork(file: File): Promise<Artwork> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024)
    throw new Error('请选择不超过 12 MB 的 JPG、PNG 或 WebP 图片');
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error();
    const { width, height } = image;
    const scale = Math.min(1, 2048 / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const portrait = canvas.toDataURL('image/webp', .92);
    const side = Math.min(width, height * .67);
    canvas.width = canvas.height = 256;
    ctx.drawImage(image, (width - side) / 2, (height - side) * .15, side, side, 0, 0, 256, 256);
    return { portrait, face: canvas.toDataURL('image/webp', .88) };
  } finally {
    image.close();
  }
}
