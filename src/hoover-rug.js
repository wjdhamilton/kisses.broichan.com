import { furnitureLocalPoint } from './furniture-placements.js?v=115-character-fart';

// Positions are fractions of the applied rug. Dirt is paint on its surface,
// independent of the loose objects that Pa or Broichan can pick up.
const patches = [
  ['paw', .12, .76, -.8], ['paw', .23, .62, -.55], ['paw', .24, .46, -.2],
  ['paw', .35, .34, .3], ['paw', .37, .18, .55],
  ['paw', .80, .77, -1.4], ['paw', .72, .67, -.95], ['paw', .59, .67, -1.3],
  ['crumbs', .13, .31], ['crumbs', .30, .83], ['crumbs', .46, .46],
  ['crumbs', .66, .26], ['crumbs', .81, .47], ['crumbs', .56, .85],
  ['lint', .19, .17, .7], ['lint', .38, .65, -.5], ['lint', .53, .23, .2],
  ['lint', .68, .48, -.3], ['lint', .85, .86, .9],
];

export function createRugDirt(rug) {
  if (!rug) return [];
  const rotationDegrees = rug.rotationDegrees ?? 0;
  const scale = Math.min(1, rug.width / 180, rug.height / 120);
  return patches.map(([kind, u, v, turn = 0]) => ({
    ...furnitureLocalPoint({ rect: rug, rotationDegrees }, { u, v }),
    kind, angle: turn + rotationDegrees * Math.PI / 180, scale,
  }));
}

export function cleanRugAtNozzle(hoover) {
  if (hoover.mode === 'finished') hoover.dirt.length = 0;
  if (hoover.mode !== 'operating' || !hoover.position) return;
  const nozzle = hoover.position;
  for (let i = hoover.dirt.length - 1; i >= 0; i--) {
    const patch = hoover.dirt[i];
    if (Math.hypot(nozzle.x - patch.x, nozzle.y - patch.y) <= 27) hoover.dirt.splice(i, 1);
  }
}

export function drawRugDirt(ctx, dirt) {
  function dab(x, y, rx, ry, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const { x, y, kind, angle, scale } of dirt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    if (kind === 'paw') {
      ctx.fillStyle = 'rgba(113,79,55,0.38)';
      dab(-1, 1.5, 8, 6, -.25);
      ctx.fillStyle = '#523e37';
      dab(0, 2, 5.2, 3.9);
      dab(-5.7, -2, 1.8, 2.6, -.5);
      dab(-2, -5.1, 1.8, 2.8, -.15);
      dab(2.2, -5.3, 1.8, 2.6, .2);
      dab(5.5, -2.2, 1.5, 2.3, .5);
    } else if (kind === 'crumbs') {
      ctx.fillStyle = '#513e37';
      dab(0, 1, 3.2, 2.1, -.4);
      ctx.fillStyle = '#d6b283';
      dab(-.6, 0, 2.6, 1.7, -.4);
      dab(5, -3, 1.3, 1);
      dab(-4, 3, 1.6, 1.1);
    } else {
      ctx.strokeStyle = '#bdb2a6';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, 1); ctx.quadraticCurveTo(-2, -5, 1, 0);
      ctx.quadraticCurveTo(3, 4, 6, -1); ctx.stroke();
    }
    ctx.restore();
  }
}
