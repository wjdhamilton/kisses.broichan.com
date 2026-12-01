function localShape(ctx, entity, inset = 0) {
  const shape = entity.rect ?? entity.circle ?? entity.ellipse;
  const width = shape.width ?? 2 * (shape.radius ?? shape.radiusX);
  const height = shape.height ?? 2 * (shape.radius ?? shape.radiusY);
  const x = -width / 2 + inset, y = -height / 2 + inset;
  ctx.beginPath();
  if (entity.rect && entity.outline === 'triangle') {
    ctx.moveTo(x, y); ctx.lineTo(-x, y); ctx.lineTo(0, -y); ctx.closePath();
  } else if (entity.rect) ctx.rect(x, y, Math.max(0, width - inset * 2), Math.max(0, height - inset * 2));
  else ctx.ellipse(0, 0, Math.max(1, width / 2 - inset), Math.max(1, height / 2 - inset), 0, 0, Math.PI * 2);
  return { width, height };
}

function atEntity(ctx, entity) {
  const s = entity.rect ?? entity.circle ?? entity.ellipse;
  ctx.translate(s.x + (s.width ?? 0) / 2, s.y + (s.height ?? 0) / 2);
  ctx.rotate((entity.rotationDegrees ?? 0) * Math.PI / 180);
}

// Applied over the furniture finish. Underside braces and upward legs
// distinguish a toppled piece from the upright upholstery and tabletops.
export function drawLivingRoomFurniture(ctx, { set, time = 0 } = {}) {
  if (!set) return;
  for (const job of [set.openingSofaJob, ...set.jobs].filter(Boolean)) {
    const entity = job.restored ? job.homeEntity : job.messEntity;
    ctx.save(); atEntity(ctx, entity);
    if (job.restored) {
      const { width, height } = localShape(ctx, entity, 3);
      ctx.strokeStyle = 'rgba(240,227,208,.38)'; ctx.lineWidth = 1; ctx.stroke();
      // A clean upholstered seam/table rim contrasts with the cross-braced
      // underside seen before Master righted the piece.
      if (entity.kind === 'ottoman') {
        ctx.beginPath(); ctx.moveTo(-width * 0.27, 0); ctx.lineTo(width * 0.27, 0); ctx.stroke();
      }
      ctx.restore(); continue;
    }
    const { width, height } = localShape(ctx, entity, 2);
    ctx.fillStyle = '#514d48'; ctx.fill();
    ctx.strokeStyle = '#e4d1aa'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-width * 0.23, -height * 0.24); ctx.lineTo(width * 0.23, height * 0.22);
    ctx.moveTo(width * 0.23, -height * 0.24); ctx.lineTo(-width * 0.23, height * 0.22);
    ctx.strokeStyle = '#aa9680'; ctx.lineWidth = 3; ctx.stroke();
    const legs = entity.outline === 'triangle'
      ? [[-0.25, -0.28], [0.25, -0.28], [0, 0.24]]
      : [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]];
    for (const [x, y] of legs) {
      ctx.fillStyle = '#1f2930'; ctx.fillRect(width * x - 3, height * y - 3, 6, 6);
      ctx.fillStyle = '#eee0ba'; ctx.fillRect(width * x - 2, height * y - 4, 4, 3);
    }
    const progress = Math.max(0, Math.min(1, job.progress ?? 0));
    if (progress > 0 && progress < 1) {
      // Small hand/work marks pulse within the unchanged collider. No visual
      // translation pretends that the furniture is moving through an actor.
      ctx.strokeStyle = '#f4dd96'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(width, height) * 0.55 + 3, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      ctx.stroke();
      const beat = Math.sin(time * 18) * 1.4;
      ctx.beginPath(); ctx.moveTo(-4, -height / 2 - 5 - beat); ctx.lineTo(0, -height / 2 - 8 - beat);
      ctx.lineTo(4, -height / 2 - 5 - beat); ctx.stroke();
    }
    ctx.restore();
  }
}
