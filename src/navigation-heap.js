// A* frontiers share the same min-heap. Equal priorities retain the original
// heap order unless a planner supplies a secondary ordering for its plateau.
function precedes(left, right) {
  return left.priority < right.priority || (left.priority === right.priority
    && (left.tieBreak ?? 0) < (right.tieBreak ?? 0));
}

export function pushNode(heap, node) {
  let index = heap.length;
  heap.push(node);
  while (index > 0) {
    const parent = Math.floor((index - 1) / 2);
    if (!precedes(node, heap[parent])) break;
    heap[index] = heap[parent];
    index = parent;
  }
  heap[index] = node;
}

export function popNode(heap) {
  const first = heap[0];
  const last = heap.pop();
  if (!heap.length) return first;
  let index = 0;
  while (index * 2 + 1 < heap.length) {
    let child = index * 2 + 1;
    if (child + 1 < heap.length && precedes(heap[child + 1], heap[child])) child++;
    if (!precedes(heap[child], last)) break;
    heap[index] = heap[child];
    index = child;
  }
  heap[index] = last;
  return first;
}
