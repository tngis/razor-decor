import { describe, expect, it } from "vitest";
import { packRows } from "@/components/liquid-metal/atlas";
import { distanceField, soften } from "@/components/liquid-metal/distance-field";

describe("packRows", () => {
  const overlap = (a: number[], b: number[]) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

  it("keeps every box on the sheet and apart from the others", () => {
    const boxes = [
      { width: 400, height: 90 },
      { width: 700, height: 120 },
      { width: 60, height: 60 },
      { width: 300, height: 40 },
      { width: 1024, height: 10 },
      { width: 5, height: 200 },
    ];
    const { width, height, slots } = packRows(boxes, 1024, 2);
    const placed = slots.map((s, i) => [s.x, s.y, boxes[i].width, boxes[i].height]);
    for (const [x, y, w, h] of placed) {
      expect(x + w).toBeLessThanOrEqual(width);
      expect(y + h).toBeLessThanOrEqual(height);
    }
    placed.forEach((a, i) => placed.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)));
  });

  it("widens the sheet for a box wider than usual", () => {
    expect(packRows([{ width: 3000, height: 50 }], 1024)).toEqual({ width: 3000, height: 50, slots: [{ x: 0, y: 0 }] });
  });

  it("starts a new row only when the current one is full", () => {
    const box = { width: 500, height: 10 };
    expect(packRows([box, box, box], 1002, 2).slots).toEqual([
      { x: 0, y: 0 },
      { x: 502, y: 0 },
      { x: 0, y: 12 },
    ]);
  });
});

describe("distanceField", () => {
  /** A filled rectangle on an empty picture. */
  const rectangle = (width: number, height: number, left: number, top: number, right: number, bottom: number) =>
    Uint8Array.from({ length: width * height }, (_, i) => {
      const x = i % width;
      const y = Math.floor(i / width);
      return x >= left && x < right && y >= top && y < bottom ? 255 : 0;
    });

  it("is positive inside, negative outside and grows towards the middle", () => {
    const field = distanceField(rectangle(20, 12, 4, 3, 16, 9), 20, 12);
    const at = (x: number, y: number) => field[y * 20 + x];
    expect(at(4, 5)).toBe(1);
    expect(at(6, 5)).toBe(3);
    expect(at(3, 5)).toBe(-1);
    expect(at(0, 5)).toBe(-4);
    // Off a corner the distance is the diagonal, not the larger side.
    expect(at(1, 0)).toBeCloseTo(-Math.hypot(3, 3));
  });

  it("matches a plain search for the nearest edge on an irregular shape", () => {
    const [width, height] = [17, 13];
    const alpha = Uint8Array.from({ length: width * height }, (_, i) => ((i * 7919) % 11 < 4 ? 255 : 0));
    const field = distanceField(alpha, width, height);
    for (let i = 0; i < alpha.length; i++) {
      let nearest = Infinity;
      for (let j = 0; j < alpha.length; j++) {
        if (alpha[j] !== alpha[i]) nearest = Math.min(nearest, Math.hypot((i % width) - (j % width), Math.floor(i / width) - Math.floor(j / width)));
      }
      expect(Math.abs(field[i])).toBeCloseTo(nearest, 4);
      expect(field[i] > 0).toBe(alpha[i] === 255);
    }
  });

  it("places the edge between pixels by how much of them is covered", () => {
    // One row: empty, a pixel covered by a quarter, by three quarters, full.
    const [, quarter, most] = distanceField([0, 64, 191, 255], 4, 1);
    expect(quarter).toBeCloseTo(-0.25, 1);
    expect(most).toBeCloseTo(0.25, 1);
  });
});

describe("soften", () => {
  it("leaves a flat field alone, borders included", () => {
    expect([...soften(new Float32Array(30).fill(2.5), 6, 5, 3)]).toEqual(new Array(30).fill(2.5));
  });

  it("lowers a ridge and spreads it evenly to both sides", () => {
    const ridge = new Float32Array(7 * 3);
    for (const y of [0, 1, 2]) ridge[y * 7 + 3] = 4;
    const row = [...soften(ridge, 7, 3, 1).slice(7, 14)];
    expect(row).toEqual([0, 0, 1, 2, 1, 0, 0]);
  });
});
