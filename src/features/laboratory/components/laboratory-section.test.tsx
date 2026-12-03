import type { Laboratory, LaboratorySelection } from '../types';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { demoLaboratories } from '../data/laboratories';
import { LaboratorySection } from './laboratory-section';

vi.mock('./laboratory-image-wheel', () => ({
  LaboratoryImageWheel: ({ laboratories, blocked, onSelect }: {
    laboratories: readonly Laboratory[];
    blocked: boolean;
    onSelect: (selection: LaboratorySelection) => void;
  }) => (
    <div data-testid="wheel" data-blocked={blocked}>
      {laboratories.map((laboratory) => (
        <button key={laboratory.id} type="button" onClick={(event) => onSelect({ laboratory, source: event.currentTarget, trigger: event.currentTarget })}>{laboratory.title}</button>
      ))}
    </div>
  ),
}));

vi.mock('./laboratory-detail', () => ({
  LaboratoryDetail: ({ selection, onClosed }: { selection: LaboratorySelection; onClosed: () => void }) => (
    <div role="dialog" aria-label={selection.laboratory.title}>
      <button type="button" onClick={onClosed}>Cerrar muestra</button>
    </div>
  ),
}));

describe('LaboratorySection composition', () => {
  it('has a distinct destination and clearly identifies temporary content', () => {
    const { container } = render(<LaboratorySection />);
    expect(container.querySelectorAll('#laboratorio')).toHaveLength(1);
    expect(container.querySelector('#que-es-celula')).toBeNull();
    expect(screen.getByRole('heading', { name: 'LUGAR DE PRUEBA, DESARROLLO Y CRUCE.' })).toHaveAttribute('id', 'laboratory-heading');
    expect(screen.getByText('LAB / MUESTRAS TEMPORALES')).toBeInTheDocument();
    expect(screen.getByTestId('wheel')).toHaveAttribute('data-blocked', 'false');
  });

  it('places the photographic cover and provisional practice before the existing archive', () => {
    const { container } = render(<LaboratorySection />);
    const section = container.querySelector('#laboratorio')!;
    expect(section).toHaveAttribute('aria-labelledby', 'laboratory-cover-heading');
    expect(screen.getByRole('heading', { name: 'LABORATORIO' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'QUÉ HACEMOS' })).toBeInTheDocument();
    expect(screen.getByText('TEXTO PROVISIONAL')).toBeInTheDocument();
    const cover = section.querySelector('[data-laboratory-cover]')!;
    const practice = section.querySelector('[data-laboratory-practice]')!;
    const archive = section.querySelector('.laboratory-section__archive')!;
    expect(cover.compareDocumentPosition(practice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(practice.compareDocumentPosition(archive) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(cover.querySelector('img:not([aria-hidden])')).toHaveAttribute('alt',
      'Una persona con camisa de rayas trabajando en un interior cálido.');
    expect(cover.querySelector('img[aria-hidden]')).toHaveAttribute('alt', '');
    expect(archive).toContainElement(screen.getByTestId('wheel'));
  });

  it('keeps one selection and blocks the wheel until the detail finishes closing', () => {
    render(<LaboratorySection />);
    fireEvent.click(screen.getByRole('button', { name: demoLaboratories[1].title }));
    expect(screen.getByRole('dialog', { name: demoLaboratories[1].title })).toBeInTheDocument();
    expect(screen.getByTestId('wheel')).toHaveAttribute('data-blocked', 'true');
    fireEvent.click(screen.getByRole('button', { name: demoLaboratories[0].title }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByRole('dialog', { name: demoLaboratories[1].title })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar muestra' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('wheel')).toHaveAttribute('data-blocked', 'false');
  });

  it('accepts replacement data without requiring demo metadata', () => {
    render(<LaboratorySection laboratories={[]} />);
    expect(screen.getByText('LAB / ESTUDIOS ABIERTOS')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
