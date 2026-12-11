"use client";

import { useEffect, useRef } from "react";

type Star = {
  x: number;
  y: number;
  z: number;
  r: number;
  phase: number;
  speed: number;
};

export default function Starfield() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let stars: Star[] = [];
    let t = 0;
    let raf = 0;

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(220, Math.round((w * h) / 11000));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        z: Math.random(),
        r: Math.random() * 1.15 + 0.25,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.012 + 0.004,
      }));
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const tw = 0.45 + 0.55 * Math.sin(t * s.speed * 60 + s.phase);
        s.x += 0.012 * (0.3 + s.z);
        if (s.x > w + 2) s.x = -2;
        const alpha = (0.18 + s.z * 0.62) * tw;
        const hue = s.z > 0.86 ? "176, 255, 214" : s.z > 0.6 ? "186, 220, 255" : "214, 230, 255";
        ctx.beginPath();
        ctx.fillStyle = `rgba(${hue}, ${alpha.toFixed(3)})`;
        ctx.arc(s.x, s.y, s.r * (0.85 + s.z * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      t += 1;
      if (!reduce) raf = requestAnimationFrame(draw);
    };

    build();
    draw();

    const onResize = () => {
      build();
      if (reduce) draw();
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(raf);
    };
  }, []);

  return <canvas ref={ref} className="starfield" aria-hidden />;
}
