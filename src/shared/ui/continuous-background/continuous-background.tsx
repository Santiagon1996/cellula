'use client';

import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

export function ContinuousBackground() {
  const rootRef = useRef<HTMLDivElement>(null);
  const compositionRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const hero = document.querySelector<HTMLElement>('.home-hero');
    const atmosphere = hero?.querySelector<HTMLElement>('.home-atmosphere');
    const intro = document.querySelector<HTMLElement>('[data-chromatic-intro]');
    const copy = intro?.querySelector<HTMLElement>('[data-introduction-copy]');
    const identityHeading = document.querySelector<HTMLElement>('[data-about-identity] h2');
    const photographs = Array.from(document.querySelectorAll<HTMLElement>('[data-chromatic-photograph]')).flatMap(element => {
      const origin = element.querySelector<HTMLElement>('[data-chromatic-origin]');
      const media = element.querySelector<HTMLElement>('[data-chromatic-media]');
      const blurred = element.querySelector<HTMLElement>('[data-chromatic-blurred]');
      return origin && media && blurred ? [{
        element, origin, media, blurred,
        destination: element.dataset.chromaticDestination === 'cream' ? 'cream' : 'slate',
      }] : [];
    });
    const lastPhotograph = photographs.at(-1)?.element;
    const composition = compositionRef.current;
    if (!hero || !atmosphere || !intro || !copy || !composition) return;
    if (typeof window.matchMedia !== 'function') return;

    gsap.registerPlugin(ScrollTrigger, useGSAP);
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const slate = composition.querySelector<HTMLElement>('[data-chromatic-layer="slate"]');
      const overlap = composition.querySelector<HTMLElement>('[data-chromatic-layer="hero-overlap"]');
      const gradient = composition.querySelector<HTMLElement>('[data-chromatic-layer="intro-gradient"]');
      const cream = composition.querySelector<HTMLElement>('[data-chromatic-layer="cream"]');
      if (!slate || !overlap || !gradient || !cream) return;
      const root = rootRef.current;
      if (!root) return;
      root.dataset.chromaticMotion = 'true';
      photographs.forEach(({ element }) => { element.dataset.chromaticPhotographReady = 'true'; });

      const creamColor = getComputedStyle(document.documentElement).getPropertyValue('--color-cream').trim() || '#ede8e0';
      gsap.set(slate, { opacity: 1 });
      const paragraphs = Array.from(copy.querySelectorAll<HTMLElement>('[data-introduction-paragraph]'));
      gsap.set(copy, { color: creamColor });
      const timeline = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
      let sequenceStart = 0;
      let sequenceRange = 1;
      const getScrollProgress = () => Math.min(
        1,
        Math.max(0, (window.scrollY - sequenceStart) / sequenceRange),
      );

      const rebuildSequence = () => {
        timeline.clear();
        timeline
          .set(atmosphere, { opacity: 1, '--chromatic-edge-fade': '0%' }, 0)
          .set(overlap, { opacity: 0 }, 0)
          .set(slate, { opacity: 1 }, 0)
          .set(gradient, { opacity: 1 }, 0)
          .set(cream, { opacity: 1 }, 0)
          .set([copy, ...paragraphs], { y: 0 }, 0)
          .set(copy, { opacity: 1 }, 0)
          .set(copy, { color: creamColor }, 0);

        // Measure layout without the existing reveal translations. Do not reset
        // paragraph opacity to 1 before initializing the paused timeline.
        gsap.set([copy, ...paragraphs], { y: 0 });
        gsap.set(copy, { opacity: 1 });
        const heroTop = hero.getBoundingClientRect().top + window.scrollY;
        const heroBottom = heroTop + hero.getBoundingClientRect().height;
        const introTop = intro.getBoundingClientRect().top + window.scrollY;
        const introBottom = introTop + intro.getBoundingClientRect().height;
        const viewport = Math.max(window.innerHeight, 1);
        const headingTop = identityHeading ? identityHeading.getBoundingClientRect().top + window.scrollY : introBottom;
        const photographBounds = photographs.map(surface => {
          const bounds = surface.element.getBoundingClientRect();
          const top = bounds.top + window.scrollY;
          return { ...surface, top, bottom: top + bounds.height };
        });
        const range = Math.max(headingTop - heroTop, introBottom - heroTop, ...photographBounds.map(({ bottom }) => bottom - heroTop), 1);
        sequenceStart = heroTop;
        sequenceRange = range;
        const at = (pageY: number) => Math.min(1, Math.max(0, (pageY - heroTop) / range));

        const blendStart = at(heroTop + (heroBottom - heroTop) * 0.2);
        const heroEnd = at(heroBottom);
        const copyBounds = copy.getBoundingClientRect();
        const copyBottom = copyBounds.bottom + window.scrollY;
        // Each paragraph owns its reading interval, even when the complete copy
        // fits in a tall viewport. The parent stays opaque during every interval.
        const readingTargets = paragraphs.length ? paragraphs : [copy];
        // A paused timeline at progress zero may not render its starting set.
        // Initialize only editorial targets before applying the measured progress.
        gsap.set(readingTargets, { opacity: 0 });
        const minimumInterval = .001;
        for (const target of readingTargets) {
          const bounds = target.getBoundingClientRect();
          const top = bounds.top + window.scrollY;
          const bottom = top + bounds.height;
          // Reserve ordered intervals even if layout is momentarily collapsed,
          // without extending the shared timeline beyond its existing range.
          const revealStart = Math.min(at(top - viewport * 0.94), 1 - minimumInterval * 2);
          const revealEnd = Math.min(1 - minimumInterval, Math.max(revealStart + minimumInterval, at(top - viewport * 0.78)));
          const fadeStart = Math.min(1 - minimumInterval, Math.max(revealEnd, at(bottom - viewport * 0.16)));
          const fadeEnd = Math.min(1, Math.max(fadeStart + minimumInterval, at(bottom + viewport * 0.02)));
          timeline
            .set(target, { opacity: 0, y: 12 }, 0)
            .fromTo(target, { opacity: 0, y: 12 }, {
              opacity: 1, y: 0, duration: revealEnd - revealStart, immediateRender: false,
            }, revealStart)
            .fromTo(target, { opacity: 1, y: 0 }, {
              opacity: 0, y: -8, duration: fadeEnd - fadeStart, immediateRender: false,
            }, fadeStart);
        }
        // Retire Slate over the measured closing-to-heading journey. Keep its
        // opaque edge behind the closing lines until they leave the viewport.
        // Only this decorative layer is masked; editorial content is untouched.
        // On compact viewports, use the journey below the fully revealed
        // closing instead of compressing the whole mask into its final exit.
        // The reading guard still keeps every visible line over opaque Slate.
        const compact = window.innerWidth < 768;
        const transitionStart = Math.max(heroBottom, copyBottom - viewport * (compact ? 0.78 : 0.16));
        const transitionEnd = Math.max(transitionStart + 1, copyBottom + viewport * 0.02, headingTop - viewport * 0.2);
        const feather = viewport * 0.48;
        // A 48vh reading tail cannot clear a compact heading gap. Limit only
        // that guard tail; the travelling mask retains its broad 48vh edge.
        const readingFeather = compact ? Math.min(feather, Math.max(1, transitionEnd - copyBottom)) : feather;
        const opacityStart = Math.min(transitionEnd, Math.max(transitionStart, copyBottom + viewport * 0.02));
        // The old underlay can already enter the last pixels of a tall Hero.
        // Preserve that T1 contribution, then retire it before the T2 mask starts.
        const editorialGap = Math.max(headingTop - copyBottom, 1);
        const bandStart = copyBottom + editorialGap * 0.12;
        const bandEnd = headingTop - editorialGap * 0.12;
        const underlayEnd = Math.min(transitionStart, heroBottom + viewport * 0.16);

        const maskStartAt = at(heroTop);
        const blendStartAt = blendStart;
        const heroEndAt = heroEnd;
        const atmosphereEndAt = at(copyBottom - viewport * 0.16);
        const transitionStartAt = at(transitionStart);
        const transitionEndAt = at(transitionEnd);
        const opacityStartAt = at(opacityStart);

        // The approved T1 source-surface mechanism, shared by both photographic
        // boundaries. Each call changes only its target and measured interval.
        const retireSurface = (surface: HTMLElement, maskStart: number, opacityStart: number,
          end: number, opacity: number) => {
          timeline
            .fromTo(surface, { '--chromatic-edge-fade': '0%' }, {
              '--chromatic-edge-fade': '48%', duration: Math.max(end - maskStart, 0.001),
              ease: 'power2.out', immediateRender: false,
            }, maskStart)
            .fromTo(surface, { opacity: 1 }, {
              opacity, duration: Math.max(end - opacityStart, 0.001),
              ease: 'power2.out', immediateRender: false,
            }, opacityStart);
        };

        timeline
          .fromTo(overlap, { opacity: 0 }, {
            opacity: 1, duration: Math.max(heroEndAt - blendStartAt, 0.001), immediateRender: false,
          }, blendStartAt);
        retireSurface(atmosphere, maskStartAt, blendStartAt, heroEndAt, 0.08);
        timeline.fromTo(atmosphere, { opacity: 0.08 }, {
            opacity: 0, duration: Math.max(atmosphereEndAt - heroEndAt, 0.001), immediateRender: false,
          }, heroEndAt)
          .fromTo(overlap, { opacity: 1 }, {
            opacity: 0, duration: Math.max(atmosphereEndAt - heroEndAt, 0.001), immediateRender: false,
          }, heroEndAt)
          .fromTo(gradient, {
            '--chromatic-transition-start': `${bandStart - heroTop}px`,
            '--chromatic-transition-end': `${bandEnd - heroTop}px`,
          }, {
            '--chromatic-transition-start': `${bandStart - heroTop - range}px`,
            '--chromatic-transition-end': `${bandEnd - heroTop - range}px`,
            duration: 1, immediateRender: false,
          }, 0)
          .fromTo(gradient, { opacity: 1 }, {
            opacity: 0, duration: Math.max(at(underlayEnd) - heroEndAt, 0.001), immediateRender: false,
          }, heroEndAt)
          .fromTo(slate, {
            '--chromatic-transition-start': `${viewport}px`,
            '--chromatic-transition-end': `${viewport + feather}px`,
          }, {
            '--chromatic-transition-start': `${-feather}px`,
            '--chromatic-transition-end': '0px',
            duration: Math.max(transitionEndAt - transitionStartAt, 0.001), immediateRender: false,
          }, transitionStartAt)
          .fromTo(slate, { '--chromatic-reading-bottom': `${copyBottom - heroTop}px` }, {
            '--chromatic-reading-bottom': `${copyBottom - heroTop - range}px`,
            duration: 1, immediateRender: false,
          }, 0)
          .fromTo(slate, { opacity: 1 }, {
            opacity: 0, ease: 'power2.out',
            duration: Math.max(transitionEndAt - opacityStartAt, 0.001), immediateRender: false,
          }, opacityStartAt);

        for (const surface of photographBounds) {
          const { origin: photographOrigin, media: photographMedia, blurred: photographBlurred,
            top: photographTop, bottom: photographBottom } = surface;
          const entryStart = at(photographTop - viewport);
          const entryEnd = at(photographTop - viewport * 0.1);
          const focusStart = at(photographTop - viewport * 0.65);
          const focusEnd = at(photographTop);
          const exitMaskStart = at(Math.max(photographTop, photographBottom - viewport * 1.1));
          const exitStart = at(Math.max(photographTop, photographBottom - viewport * 0.8));
          const exitEnd = at(photographBottom - viewport * 0.05);
          const destinationReady = at(Math.max(photographTop + 1, photographBottom - viewport));

          timeline
            .set(photographOrigin, { opacity: 1, '--chromatic-edge-fade': '0%' }, 0)
            .set(photographMedia, { opacity: 1, '--chromatic-edge-fade': '0%' }, 0)
            .set(photographBlurred, { opacity: 1 }, 0);
          if (surface.destination === 'slate') {
            timeline
              // Reuse the existing Slate layer after its T2 mask has retired.
              // It is still transparent here: restoring the mask causes no flash.
              .set(slate, {
                '--chromatic-transition-start': `${viewport}px`,
                '--chromatic-transition-end': `${viewport + feather}px`,
              }, entryStart)
              .fromTo(slate, { opacity: 0 }, {
                // Establish the destination underneath the opaque photograph
                // before its exit, so it matches the following Slate surface.
                opacity: 1, duration: Math.max(destinationReady - focusEnd, 0.001), immediateRender: false,
              }, focusEnd);
          }
          // Cream destinations already have the opaque shared/section surface
          // underneath. Only Slate destinations need to restore the Slate layer.
          timeline.fromTo(photographMedia, { '--chromatic-leading-feather': '48vh' }, {
            '--chromatic-leading-feather': '0vh',
            duration: Math.max(focusEnd - entryStart, 0.001), immediateRender: false,
          }, entryStart);
          retireSurface(photographOrigin, entryStart, entryStart, entryEnd, 0);
          retireSurface(photographMedia, exitMaskStart, exitStart, exitEnd, 0);
          // The approved photographic focus treatment: crossfade only the
          // preprocessed blurred image, then bring it back during the exit.
          timeline
            .fromTo(photographBlurred, { opacity: 1 }, {
              opacity: 0, duration: Math.max(focusEnd - focusStart, 0.001), immediateRender: false,
            }, focusStart)
            .to(photographBlurred, { opacity: 1, duration: Math.max(exitEnd - exitStart, 0.001) }, exitStart);
        }

        timeline.progress(getScrollProgress());
        // A paused timeline at exactly zero need not render its starting set.
        // Initialize the same measured mask explicitly, also on restored scroll.
        const transitionProgress = Math.min(1, Math.max(0, (window.scrollY - transitionStart) / (transitionEnd - transitionStart)));
        gsap.set(slate, {
          '--chromatic-transition-start': `${viewport - (viewport + feather) * transitionProgress}px`,
          '--chromatic-transition-end': `${(viewport + feather) * (1 - transitionProgress)}px`,
          '--chromatic-reading-bottom': `${copyBottom - window.scrollY}px`,
          '--chromatic-reading-feather': `${readingFeather}px`,
        });
        gsap.set(gradient, {
          opacity: 1 - Math.min(1, Math.max(0, (window.scrollY - heroBottom) / Math.max(1, underlayEnd - heroBottom))),
          '--chromatic-transition-start': `${bandStart - window.scrollY}px`,
          '--chromatic-transition-end': `${bandEnd - window.scrollY}px`,
        });
        if (photographBounds.some(({ destination, top }) => destination === 'slate' && window.scrollY >= top - viewport)) {
          // Preserve the restored-scroll/resize initialization used above,
          // now with the reused Slate mask fully covering the T4 viewport.
          gsap.set(slate, {
            '--chromatic-transition-start': `${viewport}px`,
            '--chromatic-transition-end': `${viewport + feather}px`,
          });
        }
      };

      rebuildSequence();
      ScrollTrigger.addEventListener('refreshInit', rebuildSequence);
      const trigger = ScrollTrigger.create({
        id: 'continuous-background-home-introduction-about',
        trigger: hero,
        start: 'top top',
        endTrigger: lastPhotograph ?? identityHeading ?? intro,
        end: lastPhotograph ? 'bottom top' : identityHeading ? 'top top' : 'bottom top',
        invalidateOnRefresh: true,
        // One measured scroll position controls every layer, including reverse scroll.
        // Native scrub is intentionally absent: this paused timeline is driven manually.
        onUpdate: () => timeline.progress(getScrollProgress()),
        onRefresh: () => timeline.progress(getScrollProgress()),
      });

      // Font metrics may settle after setup or change after a later font load.
      // Refresh the existing owner so its editorial and background geometry agree.
      let disposed = false;
      const refreshTypography = () => { if (!disposed) ScrollTrigger.refresh(); };
      document.fonts?.addEventListener?.('loadingdone', refreshTypography);
      void document.fonts?.ready.then(refreshTypography);

      return () => {
        disposed = true;
        document.fonts?.removeEventListener?.('loadingdone', refreshTypography);
        delete root.dataset.chromaticMotion;
        photographs.forEach(({ element }) => { delete element.dataset.chromaticPhotographReady; });
        ScrollTrigger.removeEventListener('refreshInit', rebuildSequence);
        trigger.kill();
        timeline.kill();
      };
    });

    return () => media.revert();
  }, { scope: rootRef });

  return (
    <div ref={rootRef} className="continuous-background" aria-hidden="true">
      <div ref={compositionRef} className="continuous-background__composition" data-chromatic-composition="home-about">
        <div className="continuous-background__layer continuous-background__layer--slate" data-chromatic-layer="slate" />
        <div className="continuous-background__layer continuous-background__layer--hero-overlap" data-chromatic-layer="hero-overlap" />
        <div className="continuous-background__layer continuous-background__layer--intro-gradient" data-chromatic-layer="intro-gradient" />
        <div className="continuous-background__layer continuous-background__layer--cream" data-chromatic-layer="cream" />
      </div>
    </div>
  );
}
