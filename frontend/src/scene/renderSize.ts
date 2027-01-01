// Limit both density and total pixels. The software path rasterizes triangles on the CPU.
export function renderSize(width: number, height: number, density: number, narrow: boolean, software: boolean) {
  const maxPixels = software ? 360_000 : narrow ? 600_000 : 1_450_000;
  const ratio = Math.min(density || 1, software ? 1 : narrow ? 1.5 : 2, Math.sqrt(maxPixels / (width * height)));
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}
