/**
 * Every shop route below `/`, deliberately empty. `default.tsx` alone is not
 * enough: on a soft navigation Next keeps a slot's previous content when
 * nothing matches, which would leave the home footer under the next page.
 */
export default function NoFooter() {
  return null;
}
