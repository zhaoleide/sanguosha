import { assetUrl } from '../assets';
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, ImagePlus, Trash2 } from 'lucide-react';
import { HEROES } from '../engine/heroes';
import type { HeroId } from '../engine/types';
import type { Artwork } from '../skins/catalog';
import { decodeArtwork } from '../skins/localArt';
import { useSkins } from '../skins/SkinProvider';
import { Portrait } from './Portrait';
import { Dialog } from './Shared';

export function Wardrobe({ hero, close }: { hero: HeroId; close: () => void }) {
  const { current, choices, equip, updateLocal } = useSkins();
  const active = current(hero);
  const [selected, select] = useState(active.id);
  const [upload, setUpload] = useState<Artwork>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const list = choices(hero);
  const custom = list.find(s => s.id === 'custom');
  if (upload) list.push({ ...upload, id: 'upload', name: '导入预览', focus: '50% 24%' });
  const index = Math.max(0, list.findIndex(s => s.id === selected));
  const preview = list[index];
  const worn = preview.id === active.id;
  const name = HEROES[hero].name;

  useEffect(() => {
    const item = gallery.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (gallery.current?.contains(document.activeElement) || document.activeElement?.matches('.wardrobe .dialog-title button')) {
      item?.focus({ preventScroll: true });
    }
    item?.scrollIntoView({ block: 'nearest' });
  }, [preview.id]);

  function step(delta: number) {
    select(list[(index + list.length + delta) % list.length].id);
  }

  async function load(file: File) {
    setBusy(true);
    setError('');
    try {
      setUpload(await decodeArtwork(file));
      select('upload');
    } catch (e) {
      setError(e instanceof DOMException ? '图片无法读取，请更换文件' :
        e instanceof Error && e.message ? e.message : '图片无法读取');
    } finally { setBusy(false); }
  }

  async function apply() {
    if (preview.id === 'upload' && upload) {
      setBusy(true);
      try { await updateLocal(hero, upload); }
      catch {
        setError('无法保存图片，请检查浏览器存储空间和权限');
        setBusy(false);
        return;
      }
      equip(hero, 'custom');
    } else {
      equip(hero, preview.id);
    }
    close();
  }

  async function remove() {
    if (!window.confirm('删除' + name + '的自选立绘？此操作无法撤销。')) return;
    setBusy(true);
    try {
      await updateLocal(hero);
      select(active.id === 'custom' ? 'original' : active.id);
    } catch { setError('无法删除，请检查浏览器存储权限'); }
    finally { setBusy(false); }
  }

  return <Dialog title={name + ' · 武将皮肤'} className="wardrobe" close={busy ? undefined : close}>
    <div className="skin-layout" onKeyDown={e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        step(e.key === 'ArrowLeft' ? -1 : 1);
      }
    }}>
      <div className="skin-preview"
        onTouchStart={e => {
          const finger = e.touches[0];
          touch.current = e.touches.length === 1 ? { x: finger.clientX, y: finger.clientY } : null;
        }}
        onTouchEnd={e => {
          if (!touch.current) return;
          const dx = e.changedTouches[0].clientX - touch.current.x;
          const dy = e.changedTouches[0].clientY - touch.current.y;
          touch.current = null;
          if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) step(dx < 0 ? 1 : -1);
        }}>
        <img className="skin-haze" src={assetUrl(preview.face)} alt="" />
        <Portrait key={preview.portrait} placement="gallery" skin={preview} alt={name + ' · ' + preview.name} />
        <button aria-label="上一款" onClick={() => step(-1)}><ChevronLeft /></button>
        <button aria-label="下一款" onClick={() => step(1)}><ChevronRight /></button>
      </div>
      <section className="skin-menu">
        <div className="skin-heading" aria-live="polite">
          <h3>{preview.name}</h3><i className="rule-line" />
          <span>{index + 1} / {list.length}</span>
        </div>
        <div ref={gallery} role="group" aria-label="可选皮肤" className="skin-list">
          {list.map(skin => <button key={skin.id} aria-pressed={skin.id === preview.id}
            onClick={() => select(skin.id)} title={skin.name} aria-current={skin.id === active.id}>
            <img src={assetUrl(skin.face)} alt="" />
            <span>{skin.name}</span>
            {skin.motion && <small>动态</small>}
            {skin.id === active.id && <i aria-label="已使用"><Check /></i>}
          </button>)}
        </div>
        {error && <div role="alert">{error}</div>}
        <div className="skin-actions">
          <input hidden type="file" ref={fileInput} accept="image/png,image/jpeg,image/webp" onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void load(file);
          }} />
          <button className="secondary" disabled={busy} onClick={() => fileInput.current?.click()}
            title="JPG、PNG 或 WebP，最多 12 MB，仅保存在此浏览器"><ImagePlus />导入</button>
          {preview.id === 'custom' && <button className="icon-button" aria-label="删除自选立绘" disabled={busy}
            onClick={remove}><Trash2 /></button>}
          <button className="gold" disabled={busy} onClick={worn ? close : apply}>
            {busy ? '处理中…' : worn ? '已使用 · 返回' : preview.id === 'upload' && custom ? '替换并使用' : '使用皮肤'}
          </button>
        </div>
      </section>
    </div>
  </Dialog>;
}
