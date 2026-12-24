export type Slot = { x: number; y: number };

/**
 * Places boxes on one sheet in rows, so everything on screen is drawn in a
 * single pass and copied out once. The gap keeps neighbours from bleeding
 * into each other.
 */
export function packRows(boxes: { width: number; height: number }[], minWidth = 1024, gap = 2): { width: number; height: number; slots: Slot[] } {
  const width = boxes.reduce((w, b) => Math.max(w, b.width), minWidth);
  let x = 0;
  let y = 0;
  let row = 0;
  const slots = boxes.map((b) => {
    if (x > 0 && x + b.width > width) {
      x = 0;
      y += row + gap;
      row = 0;
    }
    const slot = { x, y };
    x += b.width + gap;
    row = Math.max(row, b.height);
    return slot;
  });
  return { width, height: y + row, slots };
}
