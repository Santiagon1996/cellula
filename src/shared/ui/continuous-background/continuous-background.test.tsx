import { StrictMode, useLayoutEffect } from 'react';
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContinuousBackground } from './continuous-background';
import { ExhibitionFeatured } from '@/features/exhibitions/components/exhibition-featured';

type TriggerOptions = {
  id: string;
  trigger: Element;
  start: string;
  endTrigger: Element;
  end: string;
  invalidateOnRefresh: boolean;
  onUpdate: (self: { progress: number }) => void;
  onRefresh: (self: { progress: number }) => void;
};

const motion = vi.hoisted(() => ({
  reduced: false,
  add: vi.fn(),
  revert: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  refresh: vi.fn(),
  timeline: vi.fn(),
  set: vi.fn(),
  cleanups: [] as Array<() => void>,
  timelines: [] as Array<{
    clear: ReturnType<typeof vi.fn>;
    set: ReturnType<typeof vi.fn>;
    fromTo: ReturnType<typeof vi.fn>;
    to: ReturnType<typeof vi.fn>;
    progress: ReturnType<typeof vi.fn>;
    kill: ReturnType<typeof vi.fn>;
  }>,
  triggers: [] as Array<{ options: TriggerOptions; kill: ReturnType<typeof vi.fn> }>,
}));
let originalMatchMedia: PropertyDescriptor | undefined;
let originalScrollY: PropertyDescriptor | undefined;
let originalInnerWidth: PropertyDescriptor | undefined;

vi.mock('@gsap/react', () => ({
  useGSAP: (callback: () => (() => void) | undefined) => useLayoutEffect(callback, [callback]),
}));

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    refresh: motion.refresh,
    addEventListener: motion.addEventListener,
    removeEventListener: motion.removeEventListener,
    create: (options: TriggerOptions) => {
      const trigger = { options, kill: vi.fn() };
      motion.triggers.push(trigger);
      return trigger;
    },
  },
}));

vi.mock('gsap', () => ({
  default: {
    registerPlugin: vi.fn(),
    set: motion.set,
    timeline: vi.fn(() => {
      const timeline = {
        clear: vi.fn(),
        set: vi.fn(),
        fromTo: vi.fn(),
        to: vi.fn(),
        progress: vi.fn(),
        kill: vi.fn(),
      };
      timeline.clear.mockReturnValue(timeline);
      timeline.set.mockReturnValue(timeline);
      timeline.fromTo.mockReturnValue(timeline);
      timeline.to.mockReturnValue(timeline);
      motion.timelines.push(timeline);
      return timeline;
    }),
    matchMedia: () => ({
      add: (query: string, callback: () => (() => void) | undefined) => {
        motion.add(query, callback);
        if (!motion.reduced) {
          const cleanup = callback();
          if (cleanup) motion.cleanups.push(cleanup);
        }
      },
      revert: () => {
        motion.revert();
        motion.cleanups.splice(0).forEach((cleanup) => cleanup());
      },
    }),
  },
}));

function renderBackground(paragraphs = false, identity = false, photographic = false) {
  return render(
    <>
      <section className="home-hero">
        <div className="home-atmosphere" />
      </section>
      {photographic && <header data-chromatic-photograph>
        <div data-chromatic-media><div data-chromatic-blurred /></div>
        <div data-chromatic-origin />
      </header>}
      <ContinuousBackground />
      <section data-about-section data-chromatic-flow>
        <div data-chromatic-intro>
          {paragraphs ? <div data-introduction-copy>
            {Array.from({ length: 5 }, (_, index) => <p key={index} data-introduction-paragraph>Paragraph {index + 1}</p>)}
          </div> : <p data-introduction-copy>Lorem ipsum</p>}
        </div>
        {identity && <section data-about-identity><h2>About</h2></section>}
      </section>
    </>,
  );
}

function renderBothCovers(strict = false) {
  const content = <>
    <section className="home-hero"><div className="home-atmosphere" /></section>
    <ContinuousBackground />
    <section data-chromatic-intro><p data-introduction-copy>Introduction</p></section>
    <section data-about-identity><h2>About</h2></section>
    <ExhibitionFeatured />
    <header data-laboratory-cover data-chromatic-photograph>
      <div data-chromatic-media><div data-chromatic-blurred /></div>
      <div data-chromatic-origin />
    </header>
  </>;
  return render(strict ? <StrictMode>{content}</StrictMode> : content);
}

beforeEach(() => {
  originalMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY');
  originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: vi.fn() });
  motion.reduced = false;
  motion.add.mockReset();
  motion.revert.mockReset();
  motion.addEventListener.mockReset();
  motion.removeEventListener.mockReset();
  motion.timeline.mockReset();
  motion.set.mockReset();
  motion.refresh.mockReset();
  motion.timelines = [];
  motion.triggers = [];
  motion.cleanups = [];
  motion.timeline.mockImplementation(() => {
    const timeline = {
      clear: vi.fn(),
      set: vi.fn(),
      fromTo: vi.fn(),
      to: vi.fn(),
      progress: vi.fn(),
      kill: vi.fn(),
    };
    timeline.clear.mockReturnValue(timeline);
    timeline.set.mockReturnValue(timeline);
    timeline.fromTo.mockReturnValue(timeline);
    timeline.to.mockReturnValue(timeline);
    motion.timelines.push(timeline);
    return timeline;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  if (originalMatchMedia) Object.defineProperty(window, 'matchMedia', originalMatchMedia);
  else Reflect.deleteProperty(window, 'matchMedia');
  if (originalScrollY) Object.defineProperty(window, 'scrollY', originalScrollY);
  else Reflect.deleteProperty(window, 'scrollY');
  if (originalInnerWidth) Object.defineProperty(window, 'innerWidth', originalInnerWidth);
  else Reflect.deleteProperty(window, 'innerWidth');
});

function editorialFade(timeline: typeof motion.timelines[number], target: Element | null) {
  const tween = timeline.fromTo.mock.calls.find(([element, from, to]) => element === target && from.opacity === 1 && to.opacity === 0);
  expect(tween).toBeDefined();
  return [tween![0], tween![2], tween![3]] as const;
}
describe('ContinuousBackground', () => {
  it('shares focus, masks and one progress owner across Cream Featured and the unchanged Slate Laboratory', () => {
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const top = this.matches('[data-featured-exhibition]') ? 3000 : this.matches('[data-laboratory-cover]') ? 6000 : this.matches('[data-about-identity] h2') ? 2700 : this.matches('[data-introduction-copy]') ? 1100 : this.matches('[data-chromatic-intro]') ? 900 : 0;
      const height = this.matches('[data-featured-exhibition]') ? 1400 : this.matches('[data-laboratory-cover]') ? 1000 : this.matches('.home-hero') ? 900 : this.matches('[data-chromatic-intro]') ? 1600 : this.matches('[data-introduction-copy]') ? 1100 : 0;
      return { top: top - window.scrollY, bottom: top + height - window.scrollY, height, left: 0, right: 390, width: 390, x: 0, y: top - window.scrollY, toJSON: () => ({}) };
    });
    const { unmount } = renderBothCovers();
    const featured = document.querySelector('[data-featured-exhibition]')!;
    const laboratory = document.querySelector('[data-laboratory-cover]')!;
    expect(motion.timelines).toHaveLength(1);
    expect(motion.triggers).toHaveLength(1);
    expect(motion.triggers[0].options.endTrigger).toBe(laboratory);
    expect(featured).toHaveAttribute('data-chromatic-photograph-ready', 'true');
    expect(laboratory).toHaveAttribute('data-chromatic-photograph-ready', 'true');
    const timeline = motion.timelines[0], viewport = window.innerHeight;
    const mask = (target: Element | null) => timeline.fromTo.mock.calls.find(([element, , vars]) => element === target && vars['--chromatic-edge-fade'] === '48%')!;
    const featuredMask = mask(featured.querySelector('[data-chromatic-media]'));
    const laboratoryMask = mask(laboratory.querySelector('[data-chromatic-media]'));
    expect(featuredMask[2].ease).toBe(laboratoryMask[2].ease);
    expect(featuredMask[3] * 7000).toBeCloseTo(Math.max(3000, 4400 - viewport * 1.1));
    expect(laboratoryMask[3] * 7000).toBeCloseTo(Math.max(6000, 7000 - viewport * 1.1));
    const entry = mask(featured.querySelector('[data-chromatic-origin]'));
    expect(entry[3] * 7000).toBeCloseTo(3000 - viewport);
    const blurred = featured.querySelector('[data-featured-blurred]');
    const focus = timeline.fromTo.mock.calls.find(([target, , vars]) => target === blurred && vars.opacity === 0)!;
    const defocus = timeline.to.mock.calls.find(([target]) => target === blurred)!;
    expect(focus[3] * 7000).toBeCloseTo(3000 - viewport * .65);
    expect((focus[3] + focus[2].duration) * 7000).toBeCloseTo(3000);
    expect(defocus[2] * 7000).toBeCloseTo(4400 - viewport * .8);
    expect((defocus[2] - focus[3] - focus[2].duration) * 7000).toBeGreaterThan(viewport * .2);
    const slate = document.querySelector('[data-chromatic-layer="slate"]');
    const destinations = timeline.fromTo.mock.calls.filter(([target, , vars]) => target === slate && vars.opacity === 1);
    expect(destinations).toHaveLength(1); // Featured returns to Cream, not Slate.
    expect(destinations[0][3] * 7000).toBeCloseTo(6000);
    expect(timeline.fromTo.mock.calls.some(([target]) => target === featured.querySelector('h2'))).toBe(false);
    expect(timeline.fromTo.mock.calls.some(([target]) => target === featured.querySelector('[data-featured-sharp]'))).toBe(false);
    for (const y of [3900, 2800]) {
      Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
      motion.triggers[0].options.onUpdate({ progress: 0 });
      expect(timeline.progress).toHaveBeenLastCalledWith(y / 7000);
    }
    motion.addEventListener.mock.calls[0][1]();
    expect(motion.timelines).toHaveLength(1);
    expect(motion.triggers).toHaveLength(1);
    unmount();
    expect(featured).not.toHaveAttribute('data-chromatic-photograph-ready');
    expect(laboratory).not.toHaveAttribute('data-chromatic-photograph-ready');
    expect(timeline.kill).toHaveBeenCalledOnce();
    expect(motion.triggers[0].kill).toHaveBeenCalledOnce();
  });

  it('keeps both static covers when reduced motion disables the shared sequence', () => {
    motion.reduced = true;
    renderBothCovers();
    expect(motion.timelines).toHaveLength(0);
    expect(motion.triggers).toHaveLength(0);
    expect(document.querySelector('[data-chromatic-photograph-ready]')).toBeNull();
    expect(document.querySelector('[data-featured-sharp]')).not.toHaveStyle({ opacity: '0' });
    expect(document.querySelector('[data-featured-exhibition] h2')).toHaveTextContent('NOMBRE DESTACADO DEL MES');
  });

  it('keeps just one live shared owner across StrictMode remounts of both covers', () => {
    const { unmount } = renderBothCovers(true);
    expect(motion.timelines.filter(timeline => !timeline.kill.mock.calls.length)).toHaveLength(1);
    expect(motion.triggers.filter(trigger => !trigger.kill.mock.calls.length)).toHaveLength(1);
    unmount();
    expect(motion.timelines.every(timeline => timeline.kill.mock.calls.length === 1)).toBe(true);
    expect(motion.triggers.every(trigger => trigger.kill.mock.calls.length === 1)).toBe(true);
    expect(motion.removeEventListener).toHaveBeenCalledTimes(motion.addEventListener.mock.calls.length);
  });
  it('uses the same timeline, source mask and scroll progress for T1 and photographic entry/exit', () => {
    let photoHeight = 1000;
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const top = this.matches('[data-chromatic-photograph]') ? 6000 : this.matches('[data-about-identity] h2') ? 2700 : this.matches('[data-introduction-copy]') ? 1100 : this.matches('[data-chromatic-intro]') ? 900 : 0;
      const height = this.matches('[data-chromatic-photograph]') ? photoHeight : this.matches('.home-hero') ? 900 : this.matches('[data-chromatic-intro]') ? 1600 : this.matches('[data-introduction-copy]') ? 1100 : 0;
      return { top: top - window.scrollY, bottom: top + height - window.scrollY, height, left: 0, right: 390, width: 390, x: 0, y: top - window.scrollY, toJSON: () => ({}) };
    });
    const { unmount } = renderBackground(false, true, true);
    const photo = document.querySelector('[data-chromatic-photograph]')!;
    const origin = photo.querySelector('[data-chromatic-origin]');
    const photographMedia = photo.querySelector('[data-chromatic-media]');
    const blurred = photo.querySelector('[data-chromatic-blurred]');
    expect(photo).toHaveAttribute('data-chromatic-photograph-ready', 'true');
    expect(motion.timelines).toHaveLength(1);
    expect(motion.triggers).toHaveLength(1);
    const timeline = motion.timelines[0]!;
    expect(motion.triggers[0].options.endTrigger).toBe(photo);
    const mask = (target: Element | null) => timeline.fromTo.mock.calls.find(([element, , vars]) => element === target && vars['--chromatic-edge-fade'] === '48%')!;
    const homeMask = mask(document.querySelector('.home-atmosphere'));
    expect((homeMask[3] + homeMask[2].duration) * 7000).toBeCloseTo(900);
    const entry = mask(origin), exit = mask(photographMedia);
    expect(entry[3] * 7000).toBeCloseTo(6000 - window.innerHeight);
    expect((entry[3] + entry[2].duration) * 7000).toBeCloseTo(6000 - window.innerHeight * .1);
    expect(exit[3] * 7000).toBeCloseTo(Math.max(6000, 7000 - window.innerHeight * 1.1));
    expect(entry[2].ease).toBe(homeMask[2].ease);
    expect(exit[2].ease).toBe(homeMask[2].ease);
    const destination = timeline.fromTo.mock.calls.find(([target, , vars]) => target === document.querySelector('[data-chromatic-layer="slate"]') && vars.opacity === 1)!;
    expect((destination[3] + destination[2].duration) * 7000).toBeCloseTo(7000 - window.innerHeight);
    expect(timeline.fromTo).toHaveBeenCalledWith(blurred, { opacity: 1 }, expect.objectContaining({ opacity: 0 }), expect.any(Number));
    expect(timeline.to).toHaveBeenCalledWith(blurred, expect.objectContaining({ opacity: 1 }), expect.any(Number));
    for (const y of [6400, 5444]) {
      Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
      motion.triggers[0].options.onUpdate({ progress: 0 });
      expect(timeline.progress).toHaveBeenLastCalledWith(y / 7000);
    }
    photoHeight = 1400;
    motion.addEventListener.mock.calls[0][1]();
    const updatedExit = timeline.fromTo.mock.calls.filter(([target, , vars]) => target === photographMedia && vars['--chromatic-edge-fade']).at(-1)!;
    expect(updatedExit[3] * 7400).toBeCloseTo(7400 - window.innerHeight * 1.1);
    expect(motion.timelines).toHaveLength(1);
    expect(motion.triggers).toHaveLength(1);
    unmount();
    expect(photo).not.toHaveAttribute('data-chromatic-photograph-ready');
    expect(motion.triggers[0].kill).toHaveBeenCalledOnce();
    expect(motion.removeEventListener).toHaveBeenCalledWith('refreshInit', expect.any(Function));
  });
  it.each([320, 375, 390, 430])('uses the revealed closing journey at %ipx without changing its reading animation', (width) => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    const viewport = window.innerHeight;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const top = this.matches('[data-introduction-copy]') ? 1100 : this.matches('[data-about-identity] h2') ? 2400 : this.matches('[data-chromatic-intro]') ? 900 : 0;
      const height = this.matches('.home-hero') ? 900 : this.matches('[data-chromatic-intro]') ? 1500 : this.matches('[data-introduction-copy]') ? 1100 : 0;
      return { top, bottom: top + height, height, left: 0, right: width, width, x: 0, y: top, toJSON: () => ({}) };
    });
    renderBackground(false, true);
    const slate = document.querySelector('[data-chromatic-layer="slate"]');
    const timeline = motion.timelines[0]!;
    const mask = timeline.fromTo.mock.calls.find(([target, , vars]) => target === slate && vars['--chromatic-transition-end'] === '0px')!;
    const copy = document.querySelector('[data-introduction-copy]');
    const reveal = timeline.fromTo.mock.calls.find(([target]) => target === copy)!;
    const textFade = editorialFade(timeline, copy);
    const sourceFade = timeline.fromTo.mock.calls.find(([target, , vars]) => target === slate && vars.opacity === 0)!;
    const start = mask[3] * 2400;
    const end = (mask[3] + mask[2].duration) * 2400;
    expect(start).toBeCloseTo(2200 - viewport * .78);
    expect(start).toBeGreaterThan((reveal[3] + reveal[2].duration) * 2400);
    expect(textFade[2] * 2400).toBeCloseTo(2200 - viewport * .16);
    expect(sourceFade[3] * 2400).toBeCloseTo((textFade[2] + textFade[1].duration) * 2400);
    expect(end).toBeCloseTo(2400 - viewport * .2);
    const initialized = motion.set.mock.calls.find(([target, vars]) => target === slate && vars['--chromatic-reading-feather'])!;
    expect(parseFloat(initialized[1]['--chromatic-reading-feather'])).toBeCloseTo(end - 2200);
    expect(parseFloat(mask[1]['--chromatic-transition-end'])).toBeCloseTo(viewport * 1.48);
    expect(motion.timelines).toHaveLength(1);
    expect(motion.triggers).toHaveLength(1);

    // Crossing back to desktop reuses the same controller and approved formula.
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
    motion.addEventListener.mock.calls[0]![1]();
    const refreshedMask = timeline.fromTo.mock.calls.filter(([target, , vars]) => target === slate && vars['--chromatic-transition-end'] === '0px').at(-1)!;
    expect(refreshedMask[3] * 2400).toBeCloseTo(2200 - viewport * .16);
    expect(motion.set).toHaveBeenLastCalledWith(document.querySelector('[data-chromatic-layer="intro-gradient"]'), expect.any(Object));
    expect(motion.set).toHaveBeenCalledWith(slate, expect.objectContaining({ '--chromatic-reading-feather': `${viewport * .48}px` }));
    expect(motion.triggers).toHaveLength(1);
  });

  it('withdraws Slate over Cream between the measured closing and heading, preserving the reading interval', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      let top = 0;
      let height = 0;
      if (this.matches('.home-hero')) height = 900;
      if (this.matches('[data-chromatic-intro]')) { top = 900; height = 1600; }
      if (this.matches('[data-introduction-copy]')) { top = 1100; height = 1100; }
      if (this.matches('[data-about-identity] h2')) { top = 2700; height = 100; }
      return { top, bottom: top + height, height, left: 0, right: 390, width: 390, x: 0, y: top, toJSON: () => ({}) };
    });
    const { unmount } = renderBackground(false, true);
    const slate = document.querySelector('[data-chromatic-layer="slate"]');
    const timeline = motion.timelines[0]!;
    const viewport = window.innerHeight;
    const feather = viewport * .48;
    const start = Math.max(900, 2200 - viewport * .16);
    const end = Math.max(start + 1, 2200 + viewport * .02, 2700 - viewport * .2);
    expect(timeline.set).toHaveBeenCalledWith(slate, { opacity: 1 }, 0);
    expect(timeline.set).toHaveBeenCalledWith(document.querySelector('[data-chromatic-layer="cream"]'), { opacity: 1 }, 0);
    const gradient = document.querySelector('[data-chromatic-layer="intro-gradient"]');
    expect(timeline.set).toHaveBeenCalledWith(gradient, { opacity: 1 }, 0);
    const underlay = timeline.fromTo.mock.calls.find(([target, , vars]) => target === gradient && vars.opacity === 0)!;
    expect(underlay[3] * 2700).toBeCloseTo(900);
    expect((underlay[3] + underlay[2].duration) * 2700).toBeLessThan(start);
    expect(motion.set).toHaveBeenCalledWith(slate, {
      '--chromatic-transition-start': `${viewport}px`,
      '--chromatic-transition-end': `${viewport + feather}px`,
      '--chromatic-reading-bottom': '2200px',
      '--chromatic-reading-feather': `${feather}px`,
    });
    expect(timeline.fromTo).toHaveBeenCalledWith(slate, {
      '--chromatic-transition-start': `${viewport}px`,
      '--chromatic-transition-end': `${viewport + feather}px`,
    }, {
      '--chromatic-transition-start': `${-feather}px`,
      '--chromatic-transition-end': '0px',
      duration: expect.any(Number), immediateRender: false,
    }, start / 2700);
    const mask = timeline.fromTo.mock.calls.find(([target, , vars]) => target === slate && vars['--chromatic-transition-end'] === '0px')!;
    expect(mask[2].duration).toBeCloseTo((end - start) / 2700);
    expect(timeline.fromTo).toHaveBeenCalledWith(slate, {
      '--chromatic-reading-bottom': '2200px',
    }, {
      '--chromatic-reading-bottom': '-500px', duration: 1, immediateRender: false,
    }, 0);
    const fade = timeline.fromTo.mock.calls.find(([target, , vars]) => target === slate && vars.opacity === 0)!;
    expect(fade[3] * 2700).toBeCloseTo(2200 + viewport * .02);
    expect((fade[3] + fade[2].duration) * 2700).toBeCloseTo(end);
    expect(fade[2].ease).toBe('power2.out');
    expect(motion.triggers[0]!.options).toMatchObject({ endTrigger: document.querySelector('[data-about-identity] h2'), end: 'top top' });
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 2000 });
    motion.triggers[0]!.options.onUpdate({ progress: .9 });
    expect(timeline.progress).toHaveBeenLastCalledWith(2000 / 2700);
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 1000 });
    motion.triggers[0]!.options.onUpdate({ progress: .1 });
    expect(timeline.progress).toHaveBeenLastCalledWith(1000 / 2700);
    expect(motion.triggers).toHaveLength(1);
    unmount();
    expect(motion.triggers[0]!.kill).toHaveBeenCalledOnce();
  });

  it.each([500, 1700, 5500])('keeps individual reading intervals at copy height %ipx, including tall paragraphs and restored scroll', (copyHeight) => {
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 1600 });
    const step = copyHeight / 5, paragraphHeight = step - 12, range = Math.max(3300, 1300 + copyHeight);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      let top = 0, height = 0;
      if (this.matches('.home-hero')) height = 900;
      if (this.matches('[data-chromatic-intro]')) { top = 900; height = range - 900; }
      if (this.matches('[data-introduction-copy]')) { top = 1100; height = copyHeight; }
      if (this.matches('[data-introduction-paragraph]')) { top = 1100 + [...this.parentElement!.children].indexOf(this) * step; height = paragraphHeight; }
      return { top: top - window.scrollY, bottom: top + height - window.scrollY, height, left: 0, right: 768, width: 768, x: 0, y: top - window.scrollY, toJSON: () => ({}) };
    });
    const { unmount } = renderBackground(true);
    const timeline = motion.timelines[0]!, viewport = window.innerHeight;
    expect(timeline.fromTo.mock.calls.some(([target]) => target === document.querySelector('[data-introduction-copy]'))).toBe(false);
    for (const [index, paragraph] of [...document.querySelectorAll('[data-introduction-paragraph]')].entries()) {
      const top = 1100 + index * step, bottom = top + paragraphHeight;
      const reveal = timeline.fromTo.mock.calls.find(([target]) => target === paragraph)!;
      const fade = editorialFade(timeline, paragraph);
      const revealEnd = (reveal[3] + reveal[2].duration) * range;
      const fadeStart = fade[2] * range;
      expect(revealEnd).toBeCloseTo(top - viewport * .78);
      expect(fadeStart).toBeCloseTo(bottom - viewport * .16);
      expect(fadeStart).toBeGreaterThan(revealEnd);
      expect((fade[2] + fade[1].duration) * range).toBeCloseTo(bottom + viewport * .02);
      expect((fadeStart - revealEnd) / (bottom + viewport * .02 - (top - viewport * .94))).toBeGreaterThan(.6);
    }
    expect(timeline.progress).toHaveBeenLastCalledWith(1600 / range);
    motion.addEventListener.mock.calls[0]![1]();
    expect(timeline.progress).toHaveBeenLastCalledWith(1600 / range);
    expect(motion.timelines).toHaveLength(1); expect(motion.triggers).toHaveLength(1);
    unmount();
  });

  it('refreshes the existing owner after font readiness and later font loads, then cleans up', async () => {
    const previous = Object.getOwnPropertyDescriptor(document, 'fonts');
    const fonts = new EventTarget();
    let ready!: () => void;
    Object.defineProperty(fonts, 'ready', { value: new Promise<void>(resolve => { ready = resolve; }) });
    Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
    try {
      const { unmount } = renderBackground(true);
      ready(); await Promise.resolve();
      expect(motion.refresh).toHaveBeenCalledTimes(1);
      fonts.dispatchEvent(new Event('loadingdone'));
      expect(motion.refresh).toHaveBeenCalledTimes(2);
      unmount();
      fonts.dispatchEvent(new Event('loadingdone'));
      expect(motion.refresh).toHaveBeenCalledTimes(2);
    } finally {
      if (previous) Object.defineProperty(document, 'fonts', previous);
      else Reflect.deleteProperty(document, 'fonts');
    }
  });
  it('initializes editorial targets only and keeps collapsed-layout intervals ordered inside the shared range', () => {
    renderBackground(true);
    const paragraphs = [...document.querySelectorAll('[data-introduction-paragraph]')];
    expect(motion.set).toHaveBeenCalledWith(paragraphs, { opacity: 0 });
    const timeline = motion.timelines[0]!;
    for (const paragraph of paragraphs) {
      const entry = timeline.fromTo.mock.calls.find(([target, from, to]) => target === paragraph && from.opacity === 0 && to.opacity === 1)!;
      const exit = timeline.fromTo.mock.calls.find(([target, from, to]) => target === paragraph && from.opacity === 1 && to.opacity === 0)!;
      const revealStart = entry[3], revealEnd = entry[3] + entry[2].duration;
      const fadeStart = exit[3], fadeEnd = exit[3] + exit[2].duration;
      expect(revealStart).toBeGreaterThanOrEqual(0);
      expect(revealStart).toBeLessThan(revealEnd);
      expect(revealEnd).toBeLessThanOrEqual(fadeStart);
      expect(fadeStart).toBeLessThan(fadeEnd);
      expect(fadeEnd).toBeLessThanOrEqual(1);
      expect(entry[1]).toEqual({ opacity: 0, y: 12 });
      expect(exit[1]).toEqual({ opacity: 1, y: 0 });
      expect(entry[2].y).toBe(0);
      expect(exit[2].y).toBe(-8);
    }
  });
  it('lets long copy scroll naturally and holds each paragraph until its last line leaves the reading area', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      let top = 0;
      let height = 0;
      if (this.matches('.home-hero')) height = 900;
      if (this.matches('[data-chromatic-intro]')) { top = 900; height = 2100; }
      if (this.matches('[data-introduction-copy]')) { top = 1100; height = 1700; }
      if (this.matches('[data-introduction-paragraph]')) { top = 1100 + Array.from(this.parentElement!.children).indexOf(this) * 340; height = 280; }
      return { top, bottom: top + height, height, left: 0, right: 390, width: 390, x: 0, y: top, toJSON: () => ({}) };
    });
    const { unmount } = renderBackground(true);
    const viewport = window.innerHeight;
    const timeline = motion.timelines[0]!;
    const paragraphs = document.querySelectorAll('[data-introduction-paragraph]');
    for (const [index, paragraph] of Array.from(paragraphs).entries()) {
      const top = 1100 + index * 340;
      const reveal = timeline.fromTo.mock.calls.find(([target]) => target === paragraph)!;
      const fade = editorialFade(timeline, paragraph);
      const revealEnd = reveal[3] + reveal[2].duration;
      expect(revealEnd * 3000).toBeCloseTo(top - viewport * .78);
      expect(fade[2] * 3000).toBeCloseTo(top + 280 - viewport * .16);
      expect(fade[2]).toBeGreaterThan(revealEnd);
      expect(fade[1].opacity).toBe(0);
    }
    expect(timeline.fromTo.mock.calls.some(([target]) => target === document.querySelector('[data-introduction-copy]'))).toBe(false);
    const refresh = motion.addEventListener.mock.calls[0]![1];
    refresh();
    refresh();
    expect(timeline.clear).toHaveBeenCalledTimes(3);
    expect(motion.triggers).toHaveLength(1);
    unmount();
    expect(motion.triggers[0]!.kill).toHaveBeenCalledOnce();
  });

  it('retains the four decorative layers for the Hero overlap and Slate withdrawal over Cream', () => {
    renderBackground();

    expect(document.querySelector('[data-chromatic-composition="home-about"]')).toBeInTheDocument();
    expect(document.querySelector('[data-chromatic-layer="slate"]')).toBeInTheDocument();
    expect(document.querySelector('[data-chromatic-layer="hero-overlap"]')).toBeInTheDocument();
    expect(document.querySelector('[data-chromatic-layer="intro-gradient"]')).toBeInTheDocument();
    expect(document.querySelector('[data-chromatic-layer="cream"]')).toBeInTheDocument();
    expect(document.querySelector('.continuous-background')).toHaveAttribute('aria-hidden', 'true');
    expect(document.querySelector('.continuous-background')).toHaveAttribute('data-chromatic-motion', 'true');
  });

  it('coordinates the reversible Hero blend, paragraph, and Cream transition with one measured trigger', () => {
    renderBackground();

    expect(motion.add).toHaveBeenCalledWith('(prefers-reduced-motion: no-preference)', expect.any(Function));
    expect(motion.timelines).toHaveLength(1);
    expect(motion.triggers).toHaveLength(1);
    const trigger = motion.triggers[0]!;
    expect(trigger.options).toMatchObject({
      id: 'continuous-background-home-introduction-about',
      trigger: document.querySelector('.home-hero'),
      start: 'top top',
      endTrigger: document.querySelector('[data-chromatic-intro]'),
      end: 'bottom top',
      invalidateOnRefresh: true,
    });
    expect(trigger.options).not.toHaveProperty('scrub');
    expect(trigger.options).not.toHaveProperty('animation');

    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
    trigger.options.onUpdate({ progress: 0.42 });
    expect(motion.timelines[0]!.progress).toHaveBeenLastCalledWith(0);
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0.42 });
    trigger.options.onUpdate({ progress: 0.42 });
    expect(motion.timelines[0]!.progress).toHaveBeenLastCalledWith(0.42);
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0.18 });
    trigger.options.onUpdate({ progress: 0.18 });
    expect(motion.timelines[0]!.progress).toHaveBeenLastCalledWith(0.18);
    trigger.options.onRefresh({ progress: 0.42 });
    expect(motion.timelines[0]!.progress).toHaveBeenLastCalledWith(0.18);

    expect(motion.set).toHaveBeenCalledWith(document.querySelector('[data-chromatic-layer="slate"]'), { opacity: 1 });
    expect(motion.timelines[0]!.set).toHaveBeenCalledWith(
      document.querySelector('.home-atmosphere'),
      { opacity: 1, '--chromatic-edge-fade': '0%' },
      0,
    );
    const animatedTargets = motion.timelines[0]!.fromTo.mock.calls.map(([target]) => target);
    expect(animatedTargets).toEqual(expect.arrayContaining([
      document.querySelector('[data-chromatic-layer="hero-overlap"]'),
      document.querySelector('[data-chromatic-layer="slate"]'),
      document.querySelector('.home-atmosphere'),
      document.querySelector('[data-introduction-copy]'),
    ]));
    const heroFade = motion.timelines[0]!.fromTo.mock.calls.find(
      ([target, , vars]) => target === document.querySelector('.home-atmosphere') && vars.opacity === 0.08,
    );
    expect(heroFade?.[2]).toMatchObject({ opacity: 0.08, ease: 'power2.out', immediateRender: false });
    expect(motion.timelines[0]!.fromTo).toHaveBeenCalledWith(
      document.querySelector('.home-atmosphere'),
      { '--chromatic-edge-fade': '0%' },
      expect.objectContaining({ '--chromatic-edge-fade': '48%', ease: 'power2.out', immediateRender: false }),
      expect.any(Number),
    );
    expect(motion.timelines[0]!.fromTo).toHaveBeenCalledWith(
      document.querySelector('[data-introduction-copy]'),
      { opacity: 1, y: 0 },
      expect.objectContaining({ opacity: 0, y: -8, immediateRender: false }),
      expect.any(Number),
    );
    expect(motion.addEventListener).toHaveBeenCalledWith('refreshInit', expect.any(Function));
  });

  it('does not create scroll animation when reduced motion is preferred and cleans up on unmount', () => {
    motion.reduced = true;
    const { unmount } = renderBackground();

    expect(motion.timelines).toHaveLength(0);
    expect(motion.triggers).toHaveLength(0);
    expect(document.querySelector('.continuous-background')).not.toHaveAttribute('data-chromatic-motion');
    unmount();
    expect(motion.revert).toHaveBeenCalledOnce();
  });

  it('kills the single ScrollTrigger and removes its refresh handler on unmount', () => {
    const { unmount } = renderBackground();
    const trigger = motion.triggers[0]!;
    const refreshHandler = motion.addEventListener.mock.calls[0]![1];

    unmount();

    expect(trigger.kill).toHaveBeenCalledOnce();
    expect(motion.removeEventListener).toHaveBeenCalledWith('refreshInit', refreshHandler);
    expect(motion.timelines[0]!.kill).toHaveBeenCalledOnce();
  });
});
