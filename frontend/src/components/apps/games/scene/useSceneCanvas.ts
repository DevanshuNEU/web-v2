'use client';

import { useCallback, useEffect, useRef } from 'react';

export interface SceneFrame {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  dpr: number;
  /** Seconds since the last frame, 0 on a still one. */
  dt: number;
  /** Seconds since the page loaded. */
  time: number;
}

/**
 * Drive a scene canvas. It fills its box, caps the pixel ratio at 2 (a 3x
 * phone would shade more than twice the pixels for no visible gain), and
 * stops while the tab is hidden or the canvas is off screen.
 *
 * With `animate` false (reduced motion) there is no loop: the scene is drawn
 * once, and again when `redraw` is called or the box changes size.
 */
export function useSceneCanvas(draw: (frame: SceneFrame) => void, animate: boolean) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  const size = useRef({ w: 0, h: 0, dpr: 1 });
  const last = useRef(0);

  const paint = useCallback((dt: number) => {
    const ctx = canvasRef.current?.getContext('2d');
    const { w, h, dpr } = size.current;
    if (!ctx || w === 0 || h === 0) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawRef.current({ ctx, w, h, dpr, dt, time: performance.now() / 1000 });
  }, []);

  const redraw = useCallback(() => paint(0), [paint]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fit = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      size.current = { w, h, dpr };
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      paint(0);
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [paint]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!animate || !canvas || !window.requestAnimationFrame) return;
    let raf = 0;
    let visible = true;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last.current) / 1000);
      last.current = now;
      paint(dt);
      raf = requestAnimationFrame(frame);
    };
    const run = () => {
      cancelAnimationFrame(raf);
      if (document.hidden || !visible) return;
      last.current = performance.now();
      raf = requestAnimationFrame(frame);
    };
    run();
    document.addEventListener('visibilitychange', run);
    const seen = typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          run();
        });
    seen?.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', run);
      seen?.disconnect();
    };
  }, [animate, paint]);

  return { canvasRef, redraw, sizeRef: size };
}
