"use client";

import { useState } from "react";

/**
 * Changing the order of a grid or a list by a handle: dragged with a mouse or a
 * finger, or moved with the arrow keys. The items change places while dragging;
 * `onSort` gets the new order once it is let go.
 *
 *   <ul>{sort.items.map((x) => (
 *     <li key={x.id} data-sort-key={x.id}><button {...sort.handleProps(x)} className="touch-none" /></li>
 */
export function useDragSort<T>(items: T[], keyOf: (item: T) => string, onSort: (next: T[]) => void) {
  const [drag, setDrag] = useState<{ key: string; order: T[] } | null>(null);
  const [said, setSaid] = useState("");

  function moved(order: T[], key: string, to: number) {
    const from = order.findIndex((x) => keyOf(x) === key);
    if (from < 0 || to < 0 || to >= order.length || to === from) return null;
    const next = [...order];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  }

  function handleProps(item: T) {
    const key = keyOf(item);
    return {
      onPointerDown(e: React.PointerEvent) {
        if (e.button !== 0) return;
        const list = e.currentTarget.closest("ul, ol");
        let order = items;
        let under: string | undefined = key;
        setDrag({ key, order });
        // On the window: the handle itself moves in the page while it is dragged, and would lose the pointer.
        const move = (at: PointerEvent) => {
          const tiles = [...(list?.querySelectorAll<HTMLElement>("[data-sort-key]") ?? [])];
          const over = tiles.findIndex((el) => {
            const r = el.getBoundingClientRect();
            return at.clientX >= r.left && at.clientX <= r.right && at.clientY >= r.top && at.clientY <= r.bottom;
          });
          // Only on coming to another item: a tall one that has just changed places may still be under the pointer, and would jump back.
          if (tiles[over]?.dataset.sortKey === under) return;
          under = tiles[over]?.dataset.sortKey;
          const next = moved(order, key, over);
          if (next) setDrag({ key, order: (order = next) });
        };
        const end = (at: PointerEvent) => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", end);
          window.removeEventListener("pointercancel", end);
          setDrag(null);
          if (at.type === "pointerup" && order !== items) onSort(order);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", end);
        window.addEventListener("pointercancel", end);
      },
      onKeyDown(e: React.KeyboardEvent<HTMLElement>) {
        const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const to = items.indexOf(item) + step;
        const next = moved(items, key, to);
        if (!next) return;
        const handle = e.currentTarget;
        onSort(next);
        setSaid(`${to + 1}-р байр`);
        // Moving the tile in the page takes the focus off its handle.
        requestAnimationFrame(() => handle.focus());
      },
    };
  }

  return { items: drag?.order ?? items, dragging: drag?.key ?? null, said, handleProps };
}
