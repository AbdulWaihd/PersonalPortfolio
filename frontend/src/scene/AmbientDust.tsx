import { useEffect, useRef } from 'react';

interface AmbientDustProps {
  motionEnabled: boolean;
}

export function AmbientDust({ motionEnabled }: AmbientDustProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);

      let seed = 136;
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const count = motionEnabled ? 34 : 16;

      for (let i = 0; i < count; i++) {
        const x = rand() * w;
        const y = rand() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + rand() * 75 - 38, y + rand() * 96 - 48);
        ctx.strokeStyle = 'rgba(86, 88, 106, 0.055)';
        ctx.stroke();

        ctx.fillStyle = i % 3 ? 'rgba(41, 41, 73, 0.11)' : 'rgba(104, 85, 235, 0.17)';
        ctx.beginPath();
        ctx.arc(x, y, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [motionEnabled]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
    />
  );
}
