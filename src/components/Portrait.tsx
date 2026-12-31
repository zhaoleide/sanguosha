import { assetUrl } from '../assets';
import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Sparkles } from 'lucide-react';
import type { Scene } from '../skins/motion/renderer';
import { gestureTime } from '../skins/motion/timing';
import type { Skin } from '../skins/catalog';
import { useSkins } from '../skins/SkinProvider';

interface Props {
  skin: Skin;
  alt: string;
  placement: 'gallery' | 'lobby' | 'detail' | 'cutin';
  covered?: boolean;
}

export function Portrait({ skin, alt, placement, covered }: Props) {
  const { reduced, animate, setAnimate } = useSkins();
  const [failed, setFailed] = useState(false);
  const [title, setTitle] = useState('');
  const [acting, setActing] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const perform = useRef<() => void>(() => {});
  const { motion: hero, portrait, id } = skin;
  const cutin = placement === 'cutin';
  const enabled = !!hero && !reduced && animate && !covered && !failed;
  const gallery = placement === 'gallery';
  const style = placement === 'lobby' || cutin ? { objectPosition: skin.focus } : undefined;
  const className = gallery ? 'skin-art' : undefined;

  useEffect(() => {
    const target = canvas.current;
    if (!enabled || !target) return;
    let disposed = false, frame = 0;
    let scene: Scene | undefined;
    let observer: ResizeObserver | undefined;
    const fallback = () => { if (!disposed) setFailed(true); };
    target.addEventListener('webglcontextlost', fallback);

    async function start(el: HTMLCanvasElement) {
      const { prepareScene } = await import('../skins/motion/scene');
      if (disposed || !hero) return;
      const { image, mount, title } = await prepareScene(hero, id, portrait);
      if (disposed) return;
      const aspect = image.naturalWidth / image.naturalHeight;
      let limit = cutin ? 540 : Math.max(image.naturalWidth, image.naturalHeight);
      function resize() {
        const scale = Math.min(window.devicePixelRatio, 2);
        const fit = gallery || placement === 'detail' ? Math.min : Math.max;
        const desired = fit(el.clientWidth, el.clientHeight * aspect) * scale;
        const width = Math.round(Math.min(limit * Math.min(1, aspect), Math.max(320, desired)));
        if (width !== el.width) {
          el.width = width;
          el.height = Math.round(width / aspect);
        }
      }
      resize();
      observer = new ResizeObserver(resize);
      observer.observe(el);
      scene = mount(el);
      let time = 0, last = 0, slow = 0;
      let actionStart = cutin ? -.32 : placement === 'detail' ? 0 : -Infinity;
      let playing = false;
      perform.current = () => {
        if (playing) return;
        actionStart = time;
        playing = true;
        setActing(true);
      };
      function tick(now: number) {
        if (!scene || disposed) return;
        const dt = now - last;
        if (document.hidden) last = 0;
        else if (dt >= 1000 / 30 - 1) {
          slow = last && dt > 66 ? slow + 1 : 0;
          if (limit > 540 && slow >= 6) {
            limit = 540;
            resize();
          }
          if (last) time += Math.min(dt, 125) / 1000;
          const speed = cutin ? 1.55 : 1;
          scene.draw(time * speed, (time - actionStart) * speed);
          if (playing && time - actionStart >= gestureTime) {
            playing = false;
            setActing(false);
          }
          last = now;
        }
        frame = requestAnimationFrame(tick);
      }
      scene.draw(0, cutin ? .32 * 1.55 : -actionStart);
      setTitle(title);
      frame = requestAnimationFrame(tick);
    }
    start(target).catch(fallback);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      target.removeEventListener('webglcontextlost', fallback);
      scene?.dispose();
      perform.current = () => {};
      setTitle('');
      setActing(false);
    };
  }, [enabled, placement, hero, id, portrait, cutin, gallery]);

  const display = <>
    <img className={className} src={assetUrl(skin.portrait)} style={style} alt={alt}
      fetchPriority={placement === 'lobby' ? 'high' : 'auto'} />
    {enabled && <canvas key={portrait} className={gallery ? 'skin-art living-art' : 'living-art'} width={768} height={512}
      data-ready={!!title} aria-hidden="true" ref={canvas} style={style} />}
  </>;

  if (placement === 'detail') return <div className="detail-art">{display}</div>;
  return <>
    {display}
    {gallery && hero && <div className="motion-controls">
      {failed ? <span>此设备暂用静态立绘</span> : reduced ? <span>已开启减少动态效果</span> : <>
        {title && <button className="motion-play" disabled={acting} onClick={() => perform.current()}>
          <Sparkles />演绎<small>{title}</small>
        </button>}
        <button aria-pressed={animate} aria-label="动态皮肤" onClick={() => setAnimate(!animate)}>
          {animate ? <><Pause />静态</> : <><Play />动态</>}
        </button>
      </>}
    </div>}
  </>;
}
