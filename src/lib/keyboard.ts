/** Fields that bring up the on-screen keyboard. */
export const TEXT_FIELD =
  'input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=range]):not([type=date]):not([type=time]):not([type=color]):not([type=button]):not([type=submit]), textarea, [contenteditable="true"]';

/** Anything smaller is a browser toolbar coming or going. */
const KEYBOARD_MIN_PX = 120;

export const isTextField = (el: EventTarget | null): el is HTMLElement => el instanceof HTMLElement && el.matches(TEXT_FIELD);

/** Whether the keyboard covers part of the page, going by the visual viewport. */
export function keyboardOpen(vv: VisualViewport) {
  return window.innerHeight - vv.height * vv.scale > KEYBOARD_MIN_PX;
}
