import { useLayoutEffect, useRef } from 'react';
import { assetUrl } from '../assets';
import type { PlayerState } from '../engine/types';
import { blink, expression, faceFor, sampleSkin } from '../skins/expression';
import { useSkins } from '../skins/SkinProvider';
import { useSpeaker } from './VoiceShelf';

export function SeatPortrait({ player, fast }: { player: PlayerState; fast: boolean }) {
  const { current, animate, reduced } = useSkins();
  const skin = current(player.heroId);
  const face = faceFor(player.heroId, skin.id);
  const enabled = face && animate && !reduced && !fast;
  const actor = useSpeaker();
  const speaking = actor?.audible && actor.hero === player.heroId && actor.cue !== 'preview' ? actor : undefined;
  const image = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const el = canvas.current,
      art = image.current;
    if (!el || !art || !face || !enabled || (!player.alive && !speaking)) return;
    const c = el.getContext('2d');
    if (!c) return;
    let frame = 0,
      wake = 0,
      stopped = false;
    function setup() {
      if (stopped || !art?.naturalWidth) return;
      const tone = sampleSkin(art);
      let next = performance.now() + 1140 + ((player.seat * 647) % 2840);
      let last = 0,
        count = 0;
      function tick(now: number) {
        if (stopped) return;
        if (now - last < 30) {
          frame = requestAnimationFrame(tick);
          return;
        }
        const age = (now - next) / 1000;
        const mouth = speaking?.strength() ?? 0;
        expression(c!, face!, tone, blink(age), mouth);
        el!.dataset.mouth = mouth > 0.08 ? 'open' : 'rest';
        el!.dataset.eyes = blink(age) > 0.62 ? 'closed' : 'open';
        if (age > 0.24) {
          count++;
          next = now + 2990 + ((count * 701 + player.seat * 619) % 2640);
        }
        last = now;
        if (speaking || now >= next - 40) frame = requestAnimationFrame(tick);
        else
          wake = window.setTimeout(
            () => {
              frame = requestAnimationFrame(tick);
            },
            next - now - 20
          );
      }
      frame = requestAnimationFrame(tick);
    }
    if (art.complete) setup();
    else art.addEventListener('load', setup, { once: true });
    return () => {
      stopped = true;
      art.removeEventListener('load', setup);
      cancelAnimationFrame(frame);
      clearTimeout(wake);
      c.clearRect(0, 0, 240, 288);
    };
  }, [face, enabled, speaking, skin.face, player.alive, player.seat]);

  return (
    <div className="fighter" data-speaking={!!speaking}>
      <img ref={image} src={assetUrl(skin.face)} alt="" draggable={false} />
      {enabled && (
        <canvas
          className="expression"
          ref={canvas}
          width="240"
          height="288"
          data-speaking={!!speaking}
          aria-hidden="true"
        />
      )}
    </div>
  );
}
