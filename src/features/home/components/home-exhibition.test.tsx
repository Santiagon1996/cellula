import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { haloArtworks } from '@/features/exhibitions/data/halo-artworks';
import { exhibitionCopy } from '@/features/exhibitions/data/exhibition-copy';
import { homeCopy } from '../data/home-copy';
import { HomeLanding } from './home-landing';

vi.mock('@/features/about', () => ({ AboutSection: () => <section id="que-es-celula" /> }));
vi.mock('@/features/contact', () => ({ ContactSection: () => <section id="contacto" /> }));
vi.mock('@/features/laboratory', () => ({ LaboratorySection: () => <section id="laboratorio" /> }));
vi.mock('./home-navigation', () => ({ HomeNavigation: () => <nav /> }));
vi.mock('./home-identity', () => ({ HomeIdentity: () => <h1>CÈL·LULA</h1> }));
vi.mock('./home-atmosphere', () => ({ HomeAtmosphere: () => <div /> }));

describe('Exhibition CardSwap in Home', () => {
  it('server renders the real artwork deck beneath the Home section heading with connected controls', () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(<HomeLanding />);
    const section = container.querySelector('#exposiciones')!;
    expect(section).toHaveAttribute('aria-labelledby', 'home-featured-title');
    expect(section.querySelector('.home-featured__eyebrow')).toHaveTextContent(homeCopy.exhibitionsLabel);
    expect(section.querySelector('h2#home-featured-title')).toHaveTextContent(exhibitionCopy.title);
    expect(section.querySelector('.home-featured__description')).toHaveTextContent(exhibitionCopy.description);
    expect(section.querySelector('.home-featured__notice')).toBeNull();
    expect(section).not.toHaveTextContent('Selección de demostración');
    expect(section.querySelector('.exhibition-slider')).toBeNull();

    const deck = section.querySelector('.exhibition-card-swap')!;
    const cards = [...deck.querySelectorAll<HTMLElement>('.exhibition-artwork-card')];
    expect(cards.map((card) => card.dataset.artworkId)).toEqual(haloArtworks.map((artwork) => artwork.id));
    expect(cards).toHaveLength(4);
    expect(deck).toHaveAttribute('data-active-id', haloArtworks[0].id);
    expect(cards.filter((card) => card.dataset.active === 'true')).toEqual([cards[0]]);
    for (const [index, card] of cards.entries()) {
      const title = card.querySelector('.exhibition-artwork-card__title')!;
      expect(title.tagName).toBe('H3');
      expect(title.textContent).toBe(haloArtworks[index].title);
      expect(card.querySelector('img')).toHaveAttribute('alt', haloArtworks[index].alt);
    }

    const controls = [...deck.querySelectorAll('button')];
    expect(controls.map((control) => control.getAttribute('aria-label'))).toEqual([
      'Mostrar información de la obra', 'Obra anterior', 'Obra siguiente',
    ]);
    for (const control of controls) {
      expect(container.querySelector(`[id="${control.getAttribute('aria-controls')}"]`)).not.toBeNull();
    }
    expect(section.querySelector('a[href="/exposiciones"]')).toBeNull();
  });
});
