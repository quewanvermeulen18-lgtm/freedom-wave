import { useEffect, useRef } from 'react';

/**
 * Animated 3D-style background: a field of blue and black dots rolling in waves and scattering towards the right,
 * drawn on a white canvas. Pure canvas (no libraries). Shows a still frame for people who prefer reduced motion,
 * and pauses while the tab is hidden.
 */
export function DotWaves({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const COLS = 70; // along the flow (left to right)
    const ROWS = 34; // depth
    // Each dot has a fixed random "scatter" direction that grows as it travels right.
    const seeds = Array.from({ length: COLS * ROWS }, () => ({
      dx: Math.random() * 2 - 1,
      dy: Math.random() * 2 - 1,
      blue: Math.random() < 0.55,
    }));

    let w = 0;
    let h = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let raf = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const t = reduce ? 4 : (now - start) / 1000;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      const fov = Math.max(w, h) * 0.9;
      const rowGap = Math.max(18, h / ROWS) * 1.15;
      for (let r = 0; r < ROWS; r++) {
        // a tilted sheet of dots: rows nearer the bottom are closer to the viewer (bigger, darker)
        const z = 520 - r * 12;
        for (let c = 0; c < COLS; c++) {
          const s = seeds[r * COLS + c];
          // flow to the right; wrap around
          const u = (((c / COLS + t * 0.035) % 1) + 1) % 1; // 0 (left) .. 1 (right)
          const x3 = (u - 0.42) * w * 1.9;
          const wave =
            Math.sin(u * 8 + t * 1.1 + r * 0.28) * h * 0.06 +
            Math.sin(u * 3.6 - t * 0.7 + r * 0.15) * h * 0.05 +
            Math.cos(r * 0.35 + t * 0.5) * h * 0.02;
          // scatter grows towards the right edge
          const spread = Math.pow(Math.max(0, u - 0.3), 2) * w * 0.9;
          const X = x3 + s.dx * spread;
          const Y = (r - ROWS / 2) * rowGap + wave + s.dy * spread * 0.7;
          const Z = z + s.dx * spread * 0.2;
          const scale = fov / (fov + Z);
          const px = w * 0.5 + X * scale;
          const py = h * 0.5 + Y * scale;
          if (px < -10 || px > w + 10 || py < -10 || py > h + 10) continue;
          const size = Math.max(0.6, 3.4 * scale * (1 - u * 0.35));
          const alpha = Math.min(1, 0.25 + scale * 0.9) * (u > 0.92 ? (1 - u) / 0.08 : 1);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = s.blue ? '#168BFF' : '#0B0F19';
          ctx.beginPath();
          ctx.arc(px, py, size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        raf = requestAnimationFrame(draw);
      }
    };
    raf = requestAnimationFrame(draw);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={`block h-full w-full ${className}`} />;
}
