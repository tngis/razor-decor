"use client";

import { useOwnNumber } from "./own-number";
import { MAIN_PLACEHOLDER, PlatePreview, plateAspect } from "./plate-preview";

/**
 * The plate's «photo» on a product card: the live preview, leaning as the page
 * scrolls, with the customer's own number on it when they are signed in.
 */
export function PlateCardImage({ swatch, size }: { swatch?: string | null; size?: string }) {
  const own = useOwnNumber();
  return (
    // Decoration here: the card's link is already named by the product.
    <div aria-hidden>
      <PlatePreview swatch={swatch} aspect={plateAspect(size)} mainText={own || MAIN_PLACEHOLDER} className="aspect-square rounded bg-photo p-[7%]" />
    </div>
  );
}
