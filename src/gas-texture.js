// Shared feathered gas volumes for circular blasts and smaller directed toots.
// Callers own position, lifetime, hit geometry and clipping; age alone animates.
export function drawGasTexture(context, { size, age = 0, fade = 1, billows = 30, seed = 0 }) {
  if (!(size > 0) || !(fade > 0)) return;
  context.save();
  const fog = context.createRadialGradient(0, 0, 0, 0, 0, size);
  fog.addColorStop(0, `rgba(98,151,56,${0.28 * fade})`);
  fog.addColorStop(0.55, `rgba(96,155,64,${0.25 * fade})`);
  fog.addColorStop(0.86, `rgba(91,145,68,${0.1 * fade})`);
  fog.addColorStop(1, 'rgba(73,146,53,0)');
  context.fillStyle = fog;
  context.beginPath(); context.arc(0, 0, size, 0, Math.PI * 2); context.fill();
  // Distribute soft volumes through the whole cloud, rather than arranging
  // opaque discs on its edge. Stable phases keep paused redraws identical.
  for (let index = 0; index < billows; index++) {
    const phase = index * 2.39996323 + seed;
    const angle = phase + Math.sin(age * 0.8 + index * 1.7) * 0.23;
    const reach = size * Math.sqrt((index + 0.5) / billows) * 0.68;
    const drift = Math.sin(age * 1.2 + phase) * size * 0.045;
    const puffSize = size * (0.26 + Math.sin(index * 1.91 + age * 0.9) * 0.075);
    context.save();
    context.translate(Math.cos(angle) * reach + drift,
      Math.sin(angle) * reach - Math.cos(age + phase) * size * 0.035);
    context.rotate(phase + Math.sin(age * 0.55 + index) * 0.35);
    context.scale(1.18 + Math.sin(phase) * 0.22, 0.88 + Math.cos(phase * 1.3) * 0.16);
    const billow = context.createRadialGradient(-puffSize * 0.2, -puffSize * 0.25, 0, 0, 0, puffSize);
    const shadow = index % 3 === 0;
    billow.addColorStop(0, shadow ? `rgba(54,91,43,${0.17 * fade})` : `rgba(166,185,111,${0.18 * fade})`);
    billow.addColorStop(0.4, shadow ? `rgba(66,110,48,${0.14 * fade})` : `rgba(129,166,77,${0.2 * fade})`);
    billow.addColorStop(0.75, `rgba(104,153,66,${0.065 * fade})`);
    billow.addColorStop(1, 'rgba(91,139,64,0)');
    context.fillStyle = billow;
    context.fillRect(-puffSize, -puffSize, puffSize * 2, puffSize * 2);
    context.restore();
  }
  context.restore();
}
