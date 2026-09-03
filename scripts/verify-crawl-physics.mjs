import {
  CRAWL_DEEP_SPEED,
  CRAWL_NEAR_SPEED,
  crawlSpeedAtDepth,
  nextCrawlMotion,
} from "../src/crawl-physics.js";

const nearSpeed = crawlSpeedAtDepth(0);
const middleSpeed = crawlSpeedAtDepth(0.5);
const deepSpeed = crawlSpeedAtDepth(1);
if (nearSpeed !== CRAWL_NEAR_SPEED || deepSpeed !== CRAWL_DEEP_SPEED || !(nearSpeed > middleSpeed && middleSpeed > deepSpeed)) {
  throw new Error("Crawl speed does not decrease continuously with sofa depth.");
}

const initialFacing = { x: 0, y: -1 };

const straight = nextCrawlMotion({
  facing: initialFacing,
  velocity: { x: 0, y: 0 },
  input: { x: 0, y: -1 },
  depth: 0.5,
  dt: 1,
});
const worldRight = nextCrawlMotion({
  facing: initialFacing,
  velocity: { x: 0, y: 0 },
  input: { x: 1, y: 0 },
  depth: 0.5,
  dt: 1,
});
if (worldRight.facing.x !== 1 || worldRight.facing.y !== 0 || worldRight.maximumSpeed !== straight.maximumSpeed) {
  throw new Error("Crawling changes the normal world-relative WASD mapping.");
}

console.log(
  `Crawl physics PASS: speed falls from ${nearSpeed.toFixed(0)} to ${deepSpeed.toFixed(0)} with depth, ` +
  "and WASD remains world-relative while crawling.",
);
