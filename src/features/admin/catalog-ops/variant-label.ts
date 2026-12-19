/**
 * "Хар · Ган · R15" from a variant's `options` map, ordered by the product's
 * option positions when known (falls back to key order, like create_order()).
 */
export function variantLabel(options: Record<string, string> | null, optionOrder: { name: string; position: number }[] = []): string {
  const entries = Object.entries(options ?? {});
  if (!entries.length) return "—";
  const pos = new Map(optionOrder.map((o) => [o.name, o.position]));
  entries.sort(([a], [b]) => (pos.get(a) ?? 999) - (pos.get(b) ?? 999) || a.localeCompare(b));
  return entries.map(([, v]) => v).join(" · ");
}
