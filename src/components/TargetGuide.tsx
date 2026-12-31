import { useLayoutEffect, useRef, useState } from 'react';

// Only the currently hovered, keyboard-focused or explicitly picked seats get
// a line. Both the portrait and its shortcut use the engine's legal targets.
export function TargetGuide({ picked }: { picked: string[] }) {
  const ref = useRef<SVGSVGElement>(null);
  const [paths, setPaths] = useState<{ id: string; d: string }[]>([]);
  useLayoutEffect(() => {
    const svg = ref.current!;
    const root = svg.closest<HTMLElement>('.battle')!;
    const hand = root.querySelector('.hand')!;
    let frame = 0;
    const draw = () => {
      const ids = new Set(picked);
      for (const el of root.querySelectorAll<HTMLElement>('[data-aim-id]:is(:hover,:focus-visible), [data-drop=true] [data-aim-id]')) {
        ids.add(el.dataset.aimId!);
      }
      const box = svg.getBoundingClientRect();
      const selected = hand.querySelector('[data-selected=true]')?.getBoundingClientRect();
      const start = selected && selected.left >= 0 && selected.right <= box.right
        ? selected.left + selected.width / 2 - box.left : box.width / 2;
      const base = box.height - Math.min(50, box.height * .14);
      const lines = [];
      for (const id of ids) {
        const seat = root.querySelector('[data-seat-id="' + id + '"]');
        if (!seat || !svg.parentElement?.contains(seat)) continue;
        const rect = seat.getBoundingClientRect();
        const dx = rect.left + rect.width / 2 - box.left - start;
        const dy = rect.top + rect.height * .42 - box.top - base;
        const factor = Math.max(.2, 1 - rect.width * .31 / Math.hypot(dx, dy));
        lines.push({ id, d: 'M' + start + ' ' + base + ' q' + dx * .49 + ' ' +
          (dy * .46 - Math.min(74, Math.abs(dx) * .22)) + ' ' + dx * factor + ' ' + dy * factor });
      }
      setPaths(lines);
    };
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    }
    const triggers = ['pointerover', 'pointerout', 'pointermove', 'focusin', 'focusout'];
    for (const type of triggers) root.addEventListener(type, schedule);
    hand.addEventListener('scroll', schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(svg);
    draw();
    return () => {
      observer.disconnect();
      for (const type of triggers) root.removeEventListener(type, schedule);
      hand.removeEventListener('scroll', schedule);
      cancelAnimationFrame(frame);
    };
  }, [picked]);

  return <svg className="target-guide" ref={ref} aria-hidden="true">
    <defs>
      <marker id="arrow-tip" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
        <path d="M0 0 8 4 0 8 2.5 4Z" fill="#ffe29c" stroke="#602e12" strokeWidth=".5" />
      </marker>
    </defs>
    {paths.map(({ id, d }) => <g key={id} fill="none" strokeLinecap="round">
      <path d={d} stroke="#63331caa" strokeWidth="6" />
      <path d={d} stroke="#ffdf8c" strokeWidth="2.5" markerEnd="url(#arrow-tip)" />
      <path d={d} stroke="#fff" strokeWidth="1.5" pathLength="1" strokeDasharray=".045 .08" />
    </g>)}
  </svg>;
}
