'use client';

import type { CSSProperties } from 'react';
import Image from 'next/image';
import { featuredExhibition } from '../data/featured-exhibition';

/** A photographic introduction to the existing gallery; no carousel state is owned here. */
export function ExhibitionFeatured() {
  const image = featuredExhibition.image;
  const style = {
    '--featured-position': image.position,
    '--featured-position-mobile': image.mobilePosition,
  } as CSSProperties;

  return (
    <header className="exhibition-featured" style={style}
      data-featured-exhibition data-chromatic-photograph data-chromatic-destination="cream" data-editorial-status={featuredExhibition.editorialStatus}>
      <div className="exhibition-featured__media" data-chromatic-media>
        <Image src={image.src} alt={image.alt} fill sizes="(max-aspect-ratio: 9/5) 180svh, 100vw"
          className="exhibition-featured__image exhibition-featured__sharp" data-featured-sharp />
        <Image src={image.blurredSrc} alt="" aria-hidden="true" fill sizes="100vw" unoptimized
          className="exhibition-featured__image exhibition-featured__blurred" data-featured-blurred data-chromatic-blurred />
      </div>
      <div data-chromatic-origin aria-hidden="true" />
      <div className="exhibition-featured__editorial">
        <p className="exhibition-featured__label">{featuredExhibition.label}</p>
        <h2 className="exhibition-featured__title" aria-label={featuredExhibition.coverTitle.join(' ')}>{featuredExhibition.coverTitle.map((line, index) => (
          <span key={line}>{index > 0 ? ' ' : ''}{line}</span>
        ))}</h2>
      </div>
      <div className="exhibition-featured__caption">
        <p>{featuredExhibition.coverCaption}</p>
      </div>
    </header>
  );
}
