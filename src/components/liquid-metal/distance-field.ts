const FAR = 1e20;

/**
 * Distance from every pixel to the edge of a drawn shape, in pixels: positive
 * inside, negative outside. The shader turns it into the rounded surface of
 * the metal, so letters bulge the same way buttons do.
 *
 * `alpha` is the coverage (0..255) of an antialiased drawing. Edge pixels start
 * from how much of them is covered, which keeps the edge smooth between pixels.
 */
export function distanceField(alpha: ArrayLike<number>, width: number, height: number): Float32Array<ArrayBuffer> {
  const outside = new Float64Array(width * height);
  const inside = new Float64Array(width * height);
  for (let i = 0; i < outside.length; i++) {
    const cover = alpha[i] / 255;
    const past = 0.5 - cover;
    outside[i] = cover === 0 ? FAR : cover === 1 ? 0 : Math.max(0, past) ** 2;
    inside[i] = cover === 0 ? 0 : cover === 1 ? FAR : Math.max(0, -past) ** 2;
  }
  nearest(outside, width, height);
  nearest(inside, width, height);
  const field = new Float32Array(width * height);
  for (let i = 0; i < field.length; i++) field[i] = Math.sqrt(inside[i]) - Math.sqrt(outside[i]);
  return field;
}

/**
 * Rounds off the ridge along the middle of each stroke, where the distances
 * from both sides meet, and the pixel steps on slanted edges.
 */
export function soften(field: Float32Array<ArrayBuffer>, width: number, height: number, passes: number): Float32Array<ArrayBuffer> {
  let from = field;
  let to = new Float32Array(field.length);
  for (let pass = 0; pass < passes * 2; pass++) {
    const step = pass % 2 ? width : 1;
    for (let i = 0; i < from.length; i++) {
      // At the border the pixel stands in for its missing neighbour.
      const before = step === 1 ? (i % width ? from[i - 1] : from[i]) : (from[i - width] ?? from[i]);
      const after = step === 1 ? ((i + 1) % width ? from[i + 1] : from[i]) : (from[i + width] ?? from[i]);
      to[i] = (before + 2 * from[i] + after) / 4;
    }
    [from, to] = [to, from];
  }
  return from;
}

/** Squared distance to the nearest zero, in place: all columns, then all rows (Felzenszwalb and Huttenlocher). */
function nearest(grid: Float64Array, width: number, height: number) {
  const line = createLine(Math.max(width, height));
  for (let x = 0; x < width; x++) line(grid, x, width, height);
  for (let y = 0; y < height; y++) line(grid, y * width, 1, width);
}

/** One row or column: the lower envelope of the parabolas standing on its values. */
function createLine(max: number) {
  const value = new Float64Array(max);
  const at = new Uint32Array(max);
  const from = new Float64Array(max + 1);
  return (grid: Float64Array, start: number, step: number, length: number) => {
    let last = -1;
    for (let q = 0; q < length; q++) {
      value[q] = grid[start + q * step];
      let cross = -Infinity;
      while (last >= 0) {
        const p = at[last];
        cross = (value[q] + q * q - value[p] - p * p) / (2 * (q - p));
        if (cross > from[last]) break;
        last--;
        cross = -Infinity;
      }
      last++;
      at[last] = q;
      from[last] = cross;
      from[last + 1] = Infinity;
    }
    for (let q = 0, k = 0; q < length; q++) {
      while (from[k + 1] < q) k++;
      const p = at[k];
      grid[start + q * step] = value[p] + (q - p) ** 2;
    }
  };
}
