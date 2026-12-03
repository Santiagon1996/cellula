'use client';

import { useRef } from 'react';
import Image from 'next/image';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { laboratoryJourney } from '../data/laboratory-journey';

/** Local T4 surfaces; the existing wheel and the shared T1–T3 controller own no state here. */
export function LaboratoryJourney() {
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const root = rootRef.current;
    if (!root || typeof window.matchMedia !== 'function') return;
    gsap.registerPlugin(ScrollTrigger, useGSAP);
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const practice = root.querySelector('[data-laboratory-practice]');
      const bloom = root.querySelector('[data-laboratory-bloom]');
      if (!practice || !bloom) return;
      gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          id: 'laboratory-practice-bloom', trigger: practice,
          start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true,
        },
      })
        .fromTo(bloom, { opacity: 0 }, { opacity: 1, duration: .4 }, 0)
        .to(bloom, { opacity: 0, duration: .35 }, .65);
    });
    // useGSAP reverts the scoped tweens; matchMedia also releases its preference listener.
    return () => media.revert();
  }, { scope: rootRef });

  const { cover, practice } = laboratoryJourney;
  return (
    <div ref={rootRef} className="laboratory-journey">
      <header className="laboratory-journey__cover" data-laboratory-cover data-chromatic-photograph>
        <div className="laboratory-journey__photograph" data-chromatic-media>
          <Image src={cover.src} alt={cover.alt} fill sizes="100vw"
            className="laboratory-journey__image" />
          <Image src={cover.blurredSrc} alt="" aria-hidden="true" fill sizes="100vw" unoptimized
            className="laboratory-journey__image laboratory-journey__blurred" data-laboratory-blurred data-chromatic-blurred />
        </div>
        <div data-chromatic-origin aria-hidden="true" />
        <div className="laboratory-journey__cover-type">
          <h2 id="laboratory-cover-heading" aria-label="LABORATORIO"><span>LABORA</span><span>TORIO</span></h2>
        </div>
      </header>
      <section className="laboratory-journey__practice" aria-labelledby="laboratory-practice-heading"
        data-laboratory-practice data-editorial-status="provisional">
        <div className="laboratory-journey__bloom" aria-hidden="true" data-laboratory-bloom />
        <h2 id="laboratory-practice-heading" aria-label={practice.title}>QUÉ<br />HACEMOS</h2>
        <div className="laboratory-journey__copy font-mono">
          <p className="laboratory-journey__status">{practice.status}</p>
          <p>{practice.text}</p>
        </div>
      </section>
    </div>
  );
}
