import { StrictMode, useLayoutEffect } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import gsap from 'gsap';
import { ContinuousBackground } from './continuous-background';

type Options = { onUpdate: () => void; onRefresh: () => void };
const owner = vi.hoisted(() => ({
  reduced: false,
  listeners: new Set<() => void>(),
  triggers: [] as Array<{ options: Options; kill: ReturnType<typeof vi.fn> }>,
}));
vi.mock('@gsap/react', () => ({
  useGSAP: (callback: () => void, config: { scope: { current: HTMLElement | null } }) => {
    useLayoutEffect(() => {
      const context = gsap.context(callback, config.scope.current ?? undefined);
      return () => { context.revert(); };
    }, [callback, config.scope]);
  },
}));
vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    create: (options: Options) => {
      const trigger = { options, kill: vi.fn() };
      owner.triggers.push(trigger);
      return trigger;
    },
    addEventListener: (_: string, callback: () => void) => owner.listeners.add(callback),
    removeEventListener: (_: string, callback: () => void) => owner.listeners.delete(callback),
    refresh: () => {
      owner.listeners.forEach(callback => callback());
      owner.triggers.at(-1)?.options.onRefresh();
    },
  },
}));
const viewport = 800;
const top = (index: number) => 1100 + index * 340;
const bottom = (index: number) => top(index) + 280;
const current = () => owner.triggers.at(-1)!.options;
function scroll(y: number) {
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
  act(() => { current().onUpdate(); });
}
function opacity(element: Element) { return Number(gsap.getProperty(element, 'opacity')); }
function mount(strict = false) {
  const page = <>
    <section className="home-hero"><div className="home-atmosphere" /></section>
    <ContinuousBackground />
    <section data-chromatic-intro>
      <div data-introduction-copy>{Array.from({ length: 5 }, (_, i) => <p key={i} data-introduction-paragraph>Paragraph {i + 1}</p>)}</div>
    </section>
    <section data-about-identity><h2>About</h2></section>
  </>;
  const view = render(strict ? <StrictMode>{page}</StrictMode> : page);
  const paragraphs = [...view.container.querySelectorAll('[data-introduction-paragraph]')];
  expect(paragraphs).toHaveLength(5);
  return { ...view, paragraphs };
}
let scrollDescriptor: PropertyDescriptor | undefined;
let heightDescriptor: PropertyDescriptor | undefined;
let mediaDescriptor: PropertyDescriptor | undefined;
beforeEach(() => {
  owner.reduced = false; owner.triggers = []; owner.listeners.clear();
  scrollDescriptor = Object.getOwnPropertyDescriptor(window, 'scrollY');
  heightDescriptor = Object.getOwnPropertyDescriptor(window, 'innerHeight');
  mediaDescriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: viewport });
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: vi.fn((query: string) => ({
    matches: !owner.reduced, media: query, addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
  })) });
  // Keep the real GSAP timeline/CSS renderer; control only the media lifecycle.
  vi.spyOn(gsap, 'matchMedia').mockImplementation(() => {
    let context: gsap.Context | undefined;
    return {
      add: (_query: string, callback: () => void) => { if (!owner.reduced) context = gsap.context(callback); },
      revert: () => context?.revert(),
    } as unknown as ReturnType<typeof gsap.matchMedia>;
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    let y = 0, height = 0;
    if (this.matches('.home-hero')) height = 900;
    if (this.matches('[data-chromatic-intro]')) { y = 900; height = 2400; }
    if (this.matches('[data-introduction-copy]')) { y = 1100; height = 1700; }
    if (this.matches('[data-introduction-paragraph]')) { y = top([...this.parentElement!.children].indexOf(this)); height = 280; }
    if (this.matches('[data-about-identity] h2')) { y = 3500; height = 100; }
    return { top: y - window.scrollY, bottom: y + height - window.scrollY, height, left: 0, right: 390, width: 390, x: 0, y: y - window.scrollY, toJSON: () => ({}) };
  });
});
afterEach(() => {
  cleanup(); gsap.ticker.sleep(); vi.restoreAllMocks();
  for (const [key, descriptor] of [['scrollY', scrollDescriptor], ['innerHeight', heightDescriptor], ['matchMedia', mediaDescriptor]] as const) {
    if (descriptor) Object.defineProperty(window, key, descriptor);
    else Reflect.deleteProperty(window, key);
  }
});
describe('Editorial opacity with the real GSAP timeline', () => {
  it('initializes all paragraphs hidden at scroll zero, including after refresh', () => {
    const { paragraphs } = mount();
    paragraphs.forEach(p => expect(opacity(p)).toBe(0));
    act(() => { owner.listeners.forEach(callback => callback()); current().onRefresh(); });
    paragraphs.forEach(p => expect(opacity(p)).toBe(0));
  });
  it('renders all six phases independently in both directions', () => {
    const { paragraphs } = mount();
    for (const [index, paragraph] of paragraphs.entries()) {
      const rs = top(index) - viewport * .94, re = top(index) - viewport * .78;
      const fs = bottom(index) - viewport * .16, fe = bottom(index) + viewport * .02;
      const samples = [[rs - 20, 0], [(rs + re) / 2, .5], [re + 1, 1], [(re + fs) / 2, 1], [(fs + fe) / 2, .5], [fe + 20, 0]];
      for (const order of [samples, [...samples].reverse()]) for (const [y, expected] of order) {
        scroll(y);
        expect(opacity(paragraph)).toBeCloseTo(expected, 3);
      }
    }
  });
  it('preserves intermediate opacity and the existing translations across rebuilds', () => {
    const { paragraphs } = mount();
    for (const y of [top(2) - viewport * .86, bottom(2) - viewport * .07]) {
      scroll(y); const before = opacity(paragraphs[2]);
      const beforeY = Number(gsap.getProperty(paragraphs[2], 'y'));
      act(() => { owner.listeners.forEach(callback => callback()); current().onRefresh(); });
      expect(opacity(paragraphs[2])).toBeCloseTo(before, 3);
      expect(Number(gsap.getProperty(paragraphs[2], 'y'))).toBeCloseTo(beforeY, 3);
    }
  });
  it('restores a mid-scroll entry and keeps one active owner through StrictMode cleanup', () => {
    Object.defineProperty(window, 'scrollY', { configurable: true, value: top(1) - viewport * .86 });
    const { paragraphs, unmount } = mount(true);
    expect(opacity(paragraphs[1])).toBeCloseTo(.5, 3);
    expect(owner.triggers.filter(t => !t.kill.mock.calls.length)).toHaveLength(1);
    unmount();
    expect(owner.listeners.size).toBe(0);
    expect(owner.triggers.every(t => t.kill.mock.calls.length === 1)).toBe(true);
    paragraphs.forEach(p => expect(p.getAttribute('style') ?? '').not.toContain('opacity: 0'));
  });
  it('keeps reduced-motion paragraphs visible without creating a reveal owner', () => {
    owner.reduced = true;
    const { paragraphs } = mount();
    expect(owner.triggers).toHaveLength(0);
    paragraphs.forEach(p => expect(opacity(p)).toBe(1));
  });
});
