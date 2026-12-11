import { describe, expect, it } from 'vitest';
import { demoLaboratories } from '../data/laboratories';
import { laboratoryViews } from '../data/laboratory-views';
import { angularCursorSpeed, dragRotation, imageWheelGeometry, imageWheelPose, TAU, wheelFront, wheelMomentum, wheelTarget } from './image-wheel-geometry';

const views = laboratoryViews(demoLaboratories);
describe('True image wheel geometry', () => {
  it.each(['horizontal', 'vertical'] as const)('places every image on a real circular %s trajectory, including rear positions', axis => {
    const geometry = imageWheelGeometry(views, 1000, 600, axis);
    expect(geometry.step * views.length).toBeCloseTo(TAU);
    for (let i = 0; i < views.length; i++) {
      const pose = imageWheelPose(i, .27, geometry);
      const along = axis === 'horizontal' ? pose.x : pose.y;
      expect(along ** 2 + (pose.z - geometry.frontZ + geometry.radius) ** 2).toBeCloseTo(geometry.radius ** 2);
      expect(axis === 'horizontal' ? pose.rotateX : pose.rotateY).toBe(0);
    }
    expect(imageWheelPose(2, 0, geometry)[axis === 'horizontal' ? 'rotateY' : 'rotateX']).not.toBe(0);
  });
  it('derives occlusion and apparent size from depth rather than arbitrary z-index or scaling', () => {
    const geometry = imageWheelGeometry(views, 1200, 650, 'horizontal');
    const front = imageWheelPose(0, 0, geometry), side = imageWheelPose(2, 0, geometry), rear = imageWheelPose(4, 0, geometry);
    expect(front.z).toBeGreaterThan(side.z); expect(side.z).toBeGreaterThan(rear.z);
    expect(front.projectedScale).toBeGreaterThan(1); expect(rear.projectedScale).toBeLessThan(.7);
    expect(Math.abs(side.x)).toBeCloseTo(geometry.radius);
    expect(Math.abs(rear.x)).toBeLessThan(.0001);
  });
  it('preserves the approved frame ratio and deterministic uniform responsive sizes', () => {
    const geometry = imageWheelGeometry(views, 300, 560, 'vertical');
    expect(geometry).toEqual(imageWheelGeometry(views, 300, 560, 'vertical'));
    expect(new Set(geometry.dimensions.map(size => size.width)).size).toBe(1);
    expect(new Set(geometry.dimensions.map(size => size.cross)).size).toBe(1);
    geometry.dimensions.forEach((size, index) => expect(size.width / (size.height - 44)).toBeCloseTo(views[index].image.width / views[index].image.height));
    expect(imageWheelGeometry(views, 1000, 700, 'horizontal').radius).not.toBe(geometry.radius);
  });
  it('wraps a complete revolution without a seam and centres an item using the shortest existing circular navigation path', () => {
    const geometry = imageWheelGeometry(views, 1200, 650, 'horizontal');
    const a = imageWheelPose(1, .4, geometry), b = imageWheelPose(1, .4 + TAU, geometry);
    for (const property of ['x', 'y', 'z', 'rotateY'] as const) expect(a[property]).toBeCloseTo(b[property]);
    expect(Math.abs(wheelTarget(7, 0, geometry))).toBeCloseTo(geometry.step);
    expect(wheelFront(-geometry.step * 3, geometry)).toBe(3);
  });
  it('controls angular velocity with a neutral zone, opposite directions and a hard speed cap', () => {
    expect(angularCursorSpeed(.19)).toBe(0); expect(angularCursorSpeed(-.19)).toBe(0);
    expect(angularCursorSpeed(1)).toBe(-.85); expect(angularCursorSpeed(-1)).toBe(.85);
    expect(Math.abs(angularCursorSpeed(8))).toBe(.85);
    expect(Math.abs(angularCursorSpeed(.8))).toBeGreaterThan(Math.abs(angularCursorSpeed(.4)));
  });
  it('integrates touch inertia independently of frame rate and settles without snapping to a card', () => {
    const integrate = (fps: number) => {
      let velocity = 2.2, distance = 0;
      for (let i = 0; i < fps; i++) { const next = wheelMomentum(velocity, 1 / fps); velocity = next.velocity; distance += next.distance; }
      return { velocity, distance };
    };
    expect(integrate(30).distance).toBeCloseTo(integrate(120).distance, 10);
    expect(integrate(60).velocity).toBeLessThan(.004);
    expect(integrate(60).distance).toBeLessThan(.34);
    expect(wheelMomentum(-1, .016).distance).toBeLessThan(0);
    expect(dragRotation(160, 240)).toBeCloseTo(2 / 3);
    expect(dragRotation(-80, 240)).toBeCloseTo(-1 / 3);
  });
  it('keeps empty and one-view collections finite', () => {
    expect(imageWheelGeometry([], 320, 600, 'vertical').dimensions).toHaveLength(0);
    const geometry = imageWheelGeometry(views.slice(0, 1), 320, 600, 'vertical');
    expect(geometry.radius).toBe(0);
    expect(imageWheelPose(0, 0, geometry).z).toBe(geometry.frontZ);
  });
});


describe('Mobile refinement invariants', () => {
  it.each([[256, 532], [311, 568], [326, 591], [366, 652]])('centres every frontal view at viewport %s × %s without changing dimensions or depth', (width, height) => {
    const geometry = imageWheelGeometry(views, width, height, 'vertical');
    views.forEach((view, index) => {
      const rotation = -index * geometry.step;
      const pose = imageWheelPose(index, rotation, geometry);
      expect(pose.x).toBeCloseTo(0, 10); expect(pose.y).toBeCloseTo(0, 10);
      expect(pose.z).toBe(24); expect(pose.rotateX).toBeCloseTo(0, 10);
      const base = Math.min(width * .68, height * .38 * .8);
      const ratio = view.image.width / view.image.height;
      const size = 1.08;
      const expectedWidth = Math.max(1, Math.min(base * size, width * .72, (height * .64 - 44) * ratio));
      expect(geometry.dimensions[index].width).toBe(expectedWidth);
      expect(geometry.dimensions[index].height).toBe(expectedWidth / ratio + 44);
      for (const delta of [-.6, -.2, .2, .6]) {
        const moving = imageWheelPose(index, rotation + delta, geometry);
        expect(moving.z).toBeCloseTo(24 + geometry.radius * (Math.cos(delta) - 1));
        expect(moving.x).toBe(0);
      }
    });
  });
  it('preserves the original desktop transforms at every index through complete forward and reverse turns', () => {
    const geometry = imageWheelGeometry(views, 1312, 648, 'horizontal');
    for (let rotation = -TAU; rotation <= TAU; rotation += .13) views.forEach((_, index) => {
      const pose = imageWheelPose(index, rotation, geometry), angle = index * geometry.step + rotation;
      expect(pose.x).toBe(Math.sin(angle) * geometry.radius);
      expect(pose.y).toBe(geometry.dimensions[index].cross);
      expect(pose.z).toBe(36 + geometry.radius * (Math.cos(angle) - 1));
      expect(pose.rotateX).toBe(0);
      expect(pose.rotateY).toBe(Math.atan2(Math.sin(angle), Math.abs(Math.cos(angle)) + .45) * .82 * 180 / Math.PI);
    });
  });
});

describe('Uniform wheel presentation', () => {
  it.each([[256, 532], [311, 568], [326, 591], [366, 652], [689, 737], [927, 553], [1310, 648]])('matches the previous maximum frame and preserves both orbit radii at %s x %s', (width, height) => {
    for (const axis of ['horizontal', 'vertical'] as const) {
      const horizontal = axis === 'horizontal';
      const base = Math.min(horizontal ? Math.min(330, width * .25) : width * .68, height * (horizontal ? .48 : .38) * .8);
      // Independent oracle for the approved pre-unification presentation.
      const oldDimensions = views.map((view, index) => {
        const ratio = view.image.width / view.image.height;
        const cardWidth = Math.max(1, Math.min(base * [1, .72, .93, .66, 1.08, .8, .9, .7][index], width * (horizontal ? .45 : .72), (height * .64 - 44) * ratio));
        return { width: cardWidth, height: cardWidth / ratio + 44 };
      });
      const geometry = imageWheelGeometry(views, width, height, axis);
      const largest = oldDimensions.reduce((a, b) => a.width * a.height > b.width * b.height ? a : b);
      geometry.dimensions.forEach(size => { expect(size.width).toBe(largest.width); expect(size.height).toBe(largest.height); });
      const pitch = (horizontal ? oldDimensions[0].width : oldDimensions[0].height) + 20;
      const oldRadius = Math.max(1, Math.min(pitch / (2 * Math.sin(Math.PI / 8)) * .84, horizontal ? width * .42 : height * .39));
      expect(geometry.radius).toBe(oldRadius);
      expect(geometry.perspective).toBe(horizontal ? 1000 : 850);
      expect(geometry.frontZ).toBe(horizontal ? 36 : 24);
    }
  });
  it('keeps every mobile card on the same axis through complete turns in both directions', () => {
    const geometry = imageWheelGeometry(views, 326, 591, 'vertical');
    expect(geometry.dimensions.every(size => size.cross === 0)).toBe(true);
    for (let rotation = -TAU * 2; rotation <= TAU * 2; rotation += Math.PI / 36) {
      const poses = views.map((_, index) => imageWheelPose(index, rotation, geometry));
      poses.forEach(pose => {
        expect(pose.x).toBe(0);
        expect(pose.y).toBeCloseTo(Math.sin(pose.angle) * geometry.radius);
        expect(pose.z).toBeCloseTo(24 + geometry.radius * (Math.cos(pose.angle) - 1));
      });
      expect(Math.max(...poses.map(pose => pose.z)) - Math.min(...poses.map(pose => pose.z))).toBeGreaterThan(geometry.radius);
      expect(poses.some(pose => Math.abs(pose.rotateX) > 10)).toBe(true);
      expect(poses.some(pose => pose.projectedScale < 1)).toBe(true);
    }
  });
  it('shares a single presentation frame even when source image ratios differ', () => {
    const mixed = views.map((view, index) => ({ ...view, image: { ...view.image, width: index % 2 ? 1600 : 800, height: index % 2 ? 900 : 1000 } }));
    const geometry = imageWheelGeometry(mixed, 326, 591, 'vertical');
    expect(new Set(geometry.dimensions.map(size => size.width)).size).toBe(1);
    expect(new Set(geometry.dimensions.map(size => size.height)).size).toBe(1);
    expect(mixed[1].image.width).toBe(1600);
  });
});