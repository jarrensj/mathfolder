'use client';

import { useEffect, useRef } from 'react';

/**
 * Graph paper behind the page, with a live three.js chart plotted on it.
 *
 * The paper is plain CSS and paints with the first frame.
 * three.js is a separate chunk, fetched only once the page is interactive and
 * idle, so it never competes with first paint or hydration. If it cannot load
 * (no WebGL, data saver, offline) the page simply stays as static paper.
 */
export default function Backdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;

    let cancelled = false;
    let dispose: (() => void) | undefined;

    const load = () => {
      import('./backdrop/scene')
        .then(({ mount }) => {
          if (cancelled) return;
          dispose = mount({
            canvas,
            onReady: () => {
              canvas.dataset.live = '';
            },
          });
        })
        .catch(() => {
          // No WebGL or the chunk failed to load: keep the static paper.
        });
    };

    const idle = typeof window.requestIdleCallback === 'function';
    const handle = idle ? window.requestIdleCallback(load, { timeout: 1200 }) : window.setTimeout(load, 1);

    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
      dispose?.();
    };
  }, []);

  return (
    <div aria-hidden className="graph-paper pointer-events-none fixed inset-0 overflow-hidden">
      <canvas
        ref={canvasRef}
        className="h-full w-full opacity-0 transition-opacity duration-700 data-[live]:opacity-100"
      />
    </div>
  );
}
