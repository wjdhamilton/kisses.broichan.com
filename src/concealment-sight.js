import { broichanCrawlSightPoints } from './broichan-renderer.js?v=33-any-target-angle';
import { insideCrawlRect } from './bedroom-desks.js?v=2-character-fart';

// The same covered footprint drives the player's ghosted drawing and sight.
// At an entrance, the exposed rear is still a legitimate sight target. Walls
// and the bed itself continue to occlude rays to those exposed points.
export function crawlCoverRect(zone, furniture) {
  return !zone?.partialBedCrawl && furniture?.rect
    ? { ...furniture.rect, rotationDegrees: furniture.rotationDegrees ?? 0 } : zone?.traversalRect;
}

export function uncoveredPlayerPoints(player, zone, pose = {}, time = 0, coverRect = zone?.traversalRect) {
  if (!zone?.hidesFromWatchers) return [player];
  return broichanCrawlSightPoints(player, pose, time).filter(point => !insideCrawlRect(point, coverRect));
}

export function clipCrawlCover(context, rect, outside = false) {
  context.beginPath();
  if (outside) context.rect(-10000, -10000, 20000, 20000);
  context.save();
  context.translate(rect.x + rect.width / 2, rect.y + rect.height / 2);
  context.rotate((rect.rotationDegrees ?? 0) * Math.PI / 180);
  context.rect(-rect.width / 2, -rect.height / 2, rect.width, rect.height);
  context.restore();
  context.clip(outside ? 'evenodd' : 'nonzero');
}
