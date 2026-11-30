/** An optional frame supplied by the existing scroll owner, never another loop. */
export type LiquidGradientScrollFrame = { progress: number; from: string; to: string };
type Receiver = (frame: LiquidGradientScrollFrame | null) => void;
const receivers = new WeakMap<Element, Receiver>();
const pending = new WeakMap<Element, LiquidGradientScrollFrame | null>();

export function setLiquidGradientScrollFrame(root: Element, frame: LiquidGradientScrollFrame | null) {
  pending.set(root, frame);
  // The fallback must be correct even before React's renderer effect registers.
  if (root instanceof HTMLElement) {
    if (frame) {
      root.dataset.chromaticFrame = String(frame.progress);
      root.style.setProperty('--liquid-scroll-from', frame.from);
      root.style.setProperty('--liquid-scroll-to', frame.to);
      root.style.setProperty('--liquid-scroll-progress', String(Math.min(1, Math.max(0, frame.progress / .85))));
    } else {
      delete root.dataset.chromaticFrame;
      for (const property of ['--liquid-scroll-from', '--liquid-scroll-to', '--liquid-scroll-progress']) root.style.removeProperty(property);
    }
  }
  receivers.get(root)?.(frame);
}

export function registerLiquidGradientControl(root: Element, receiver: Receiver) {
  receivers.set(root, receiver);
  if (pending.has(root)) receiver(pending.get(root) ?? null);
  return () => { receivers.delete(root); pending.delete(root); };
}
