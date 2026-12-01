
"use client";

import { useEffect, useRef } from "react";

export default function LiquidMarbleBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationId = 0;
    let lastFrame = 0;
    let time = 0;

    const perm = new Uint8Array(512);
    const values = Array.from({ length: 256 }, (_, i) => i);

    let seed = 12345;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 255; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }

    for (let i = 0; i < 256; i++) {
      perm[i] = perm[i + 256] = values[i];
    }

    const fade = (t: number) =>
      t * t * t * (t * (t * 6 - 15) + 10);

    const lerp = (a: number, b: number, t: number) =>
      a + (b - a) * t;

    function noise(x: number, y: number) {
      const X = Math.floor(x) & 255;
      const Y = Math.floor(y) & 255;

      x -= Math.floor(x);
      y -= Math.floor(y);

      const u = fade(x);
      const v = fade(y);

      const aa = perm[perm[X] + Y] / 255;
      const ab = perm[perm[X] + Y + 1] / 255;
      const ba = perm[perm[X + 1] + Y] / 255;
      const bb = perm[perm[X + 1] + Y + 1] / 255;

      return lerp(
        lerp(aa, ba, u),
        lerp(ab, bb, u),
        v
      );
    }

    function fbm(x: number, y: number) {
      let value = 0;
      let amplitude = 0.5;

      for (let i = 0; i < 5; i++) {
        value += amplitude * noise(x, y);
        x *= 2.05;
        y *= 2.05;
        amplitude *= 0.5;
      }

      return value;
    }

    const render = (timestamp: number) => {
      animationId = requestAnimationFrame(render);

      // Limit rendering to approximately 12 frames per second.
      if (timestamp - lastFrame < 80) return;
      lastFrame = timestamp;

      const width = canvas.width;
      const height = canvas.height;

      if (!width || !height) return;

      time += 0.012;

      const image = ctx.createImageData(width, height);
      const data = image.data;

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const nx = x / 110;
          const ny = y / 110;

          const qx = fbm(nx + time * 0.35, ny);
          const qy = fbm(nx + 5.2, ny + 1.3 + time * 0.3);

          const val = fbm(
            nx + 4 * qx + time * 0.2,
            ny + 4 * qy
          );

          let r: number;
          let g: number;
          let b: number;

          if (val > 0.63 && val < 0.665) {
            const glow = (val - 0.63) / 0.035;
            r = lerp(197, 241, glow);
            g = lerp(139, 208, glow);
            b = lerp(56, 138, glow);
          } else if (val >= 0.665) {
            const t = Math.min(1, (val - 0.665) * 3);
            r = lerp(85, 135, t);
            g = 0;
            b = lerp(7, 15, t);
          } else {
            const t = (val / 0.63) ** 2;
            r = lerp(31, 85, t);
            g = 0;
            b = lerp(2, 7, t);
          }

          const index = (y * width + x) * 4;

          data[index] = r;
          data[index + 1] = g;
          data[index + 2] = b;
          data[index + 3] = 255;
        }
      }

      ctx.putImageData(image, 0, 0);
    };

    const resize = () => {
      const scale = 0.35;
      canvas.width = Math.max(1, Math.floor(window.innerWidth * scale));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * scale));
    };

    resize();
    window.addEventListener("resize", resize);
    animationId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="liquid-marble-background"
      aria-hidden="true"
    />
  );
}
