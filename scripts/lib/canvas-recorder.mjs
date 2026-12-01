// This recorder uses Canvas's affine-transform rules. It checks the emitted
// geometry, rather than assuming which local origin or rotation the rig uses.
export class CanvasRecorder {
  constructor() {
    this.matrix = [1, 0, 0, 1, 0, 0];
    this.globalAlpha = 1;
    this.stack = [];
    this.fills = [];
  }
  point(x, y) {
    const [a, b, c, d, e, f] = this.matrix;
    return { x: a * x + c * y + e, y: b * x + d * y + f };
  }
  transform(a, b, c, d, e, f) {
    const [aa, bb, cc, dd, ee, ff] = this.matrix;
    this.matrix = [aa * a + cc * b, bb * a + dd * b, aa * c + cc * d, bb * c + dd * d, aa * e + cc * f + ee, bb * e + dd * f + ff];
  }
  translate(x, y) { this.transform(1, 0, 0, 1, x, y); }
  rotate(angle) { this.transform(Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle), 0, 0); }
  scale(x, y) { this.transform(x, 0, 0, y, 0, 0); }
  save() { this.stack.push({ matrix: [...this.matrix], globalAlpha: this.globalAlpha, fillStyle: this.fillStyle }); }
  restore() { Object.assign(this, this.stack.pop()); }
  beginPath() { this.path = []; }
  moveTo(x, y) { this.path.push(this.point(x, y)); }
  lineTo(x, y) { this.path.push(this.point(x, y)); }
  quadraticCurveTo(cx, cy, x, y) { this.path.push(this.point(cx, cy), this.point(x, y)); }
  bezierCurveTo(c1x, c1y, c2x, c2y, x, y) { this.path.push(this.point(c1x, c1y), this.point(c2x, c2y), this.point(x, y)); }
  ellipse(x, y) { this.path.push(this.point(x, y)); }
  arc(x, y) { this.path.push(this.point(x, y)); }
  closePath() {}
  stroke() {}
  fill() { this.fills.push({ points: [...this.path], style: this.fillStyle, alpha: this.globalAlpha }); }
  createLinearGradient(x0, y0, x1, y1) {
    return { type: "linear", start: this.point(x0, y0), end: this.point(x1, y1), stops: [], addColorStop(offset, color) { this.stops.push({ offset, color }); } };
  }
  createRadialGradient() { return { type: "radial", addColorStop() {} }; }
}
