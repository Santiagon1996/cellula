import { StrictMode, useLayoutEffect } from 'react';
import { act, render, screen } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExhibitionFeatured } from './exhibition-featured';
import { featuredExhibition } from '../data/featured-exhibition';

const motion = vi.hoisted(() => ({
  reduced: false,
  timelines: [] as Array<{ config: Record<string, unknown>; fromTo: ReturnType<typeof vi.fn>; to: ReturnType<typeof vi.fn>; kill: ReturnType<typeof vi.fn>; scrollTrigger: { kill: ReturnType<typeof vi.fn> } }>,
  cleanups: [] as Array<() => void>,
}));
vi.mock('@gsap/react', () => ({ useGSAP: (callback: () => (() => void) | undefined) => useLayoutEffect(callback, [callback]) }));
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: {} }));
vi.mock('gsap', () => ({ default: {
  registerPlugin: vi.fn(),
  timeline: (config: Record<string, unknown>) => {
    const timeline = { config, fromTo: vi.fn(), to: vi.fn(), kill: vi.fn(), scrollTrigger: { kill: vi.fn() } };
    timeline.fromTo.mockReturnValue(timeline);
    timeline.to.mockReturnValue(timeline);
    motion.timelines.push(timeline);
    return timeline;
  },
  matchMedia: () => ({
    add: (_query: string, callback: () => (() => void) | undefined) => {
      if (!motion.reduced) { const cleanup = callback(); if (cleanup) motion.cleanups.push(cleanup); }
    },
    revert: () => motion.cleanups.splice(0).forEach(cleanup => cleanup()),
  }),
} }));

beforeEach(() => {
  motion.reduced = false;
  motion.timelines = [];
  motion.cleanups = [];
  vi.stubGlobal('matchMedia', vi.fn());
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('Featured Exhibition photographic cover', () => {
  it('server renders the real photograph, one accessible image and provisional editorial content', () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(<ExhibitionFeatured />);
    const image = container.querySelector<HTMLImageElement>('[data-featured-sharp]')!;
    expect(decodeURIComponent(image.src)).toContain(featuredExhibition.image.src);
    expect(image.alt).toBe(featuredExhibition.image.alt);
    expect(image.style.opacity).not.toBe('0');
    expect(container.querySelector('[data-featured-blurred]')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('h2')).toHaveTextContent(featuredExhibition.coverTitle.join(' '));
    expect(container.querySelector('[data-editorial-status]')).toHaveAttribute('data-editorial-status', 'pending-confirmation');
    expect(container).toHaveTextContent('DESTACADO DEL MES');
    expect(container).toHaveTextContent(featuredExhibition.coverCaption);
    expect(container.querySelectorAll('h2 span')).toHaveLength(3);
    expect(container.querySelector('[data-featured-veil], .exhibition-featured__wash')).toBeNull();
    expect(container.querySelectorAll('button, a, canvas')).toHaveLength(0);
  });

  it('delegates photographic motion to the shared controller without a competing timeline', () => {
    render(<ExhibitionFeatured />);
    const cover = document.querySelector('[data-featured-exhibition]')!;
    expect(cover).toHaveAttribute('data-chromatic-photograph');
    expect(cover).toHaveAttribute('data-chromatic-destination', 'cream');
    expect(cover.querySelector('[data-chromatic-origin]')).toHaveAttribute('aria-hidden', 'true');
    expect(cover.querySelector('[data-chromatic-blurred]')).toBe(cover.querySelector('[data-featured-blurred]'));
    expect(cover.querySelector('[data-featured-sharp]')?.parentElement).toBe(cover.querySelector('[data-chromatic-media]'));
    expect(motion.timelines).toHaveLength(0);
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'NOMBRE DESTACADO DEL MES', level: 2 })).toBeVisible();
  });

  it('retains the sharp static presentation with reduced motion', () => {
    motion.reduced = true;
    render(<ExhibitionFeatured />);
    expect(motion.timelines).toHaveLength(0);
    expect(screen.getByRole('img')).toHaveAttribute('alt', featuredExhibition.image.alt);
    expect(screen.getByText(featuredExhibition.coverCaption)).toBeVisible();
  });

  it('mounts and unmounts in StrictMode without introducing another motion owner', () => {
    const { unmount } = render(<StrictMode><ExhibitionFeatured /></StrictMode>);
    expect(motion.timelines).toHaveLength(0);
    expect(motion.cleanups).toHaveLength(0);
    unmount();
    expect(motion.timelines).toHaveLength(0);
    expect(motion.cleanups).toHaveLength(0);
  });

  it('hydrates the server photograph and heading without replacing nodes or recoverable errors', async () => {
    motion.reduced = true;
    const container = document.createElement('div');
    container.innerHTML = renderToString(<ExhibitionFeatured />);
    document.body.append(container);
    const image = container.querySelector('[data-featured-sharp]');
    const heading = container.querySelector('h2');
    const onRecoverableError = vi.fn();
    let root: ReturnType<typeof hydrateRoot> | undefined;
    try {
      await act(async () => { root = hydrateRoot(container, <ExhibitionFeatured />, { onRecoverableError }); });
      expect(container.querySelector('[data-featured-sharp]')).toBe(image);
      expect(container.querySelector('h2')).toBe(heading);
      expect(onRecoverableError).not.toHaveBeenCalled();
    } finally {
      await act(async () => { root?.unmount(); });
      container.remove();
    }
  });
});
