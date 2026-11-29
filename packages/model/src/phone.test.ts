import { describe, expect, it } from 'vitest';
import {
  automaticPhoneFrame,
  createEmptyProject,
  createGroupObject,
  createHistory,
  createShapeObject,
  migrateToCurrent,
  parseProject,
  PHONE_SIZE,
  phoneView,
} from './index';

/** The phone layout (docs/briefs/B43-phone-layout.md). */

describe('phoneView', () => {
  it('is the course itself when it has no phone layout', () => {
    const project = createEmptyProject();
    expect(phoneView(project)).toBe(project);
  });

  it('places an unplaced object scaled to the phone’s width, centred in its height', () => {
    const frame = { x: 640, y: 360, width: 200, height: 100, rotation: 15 };
    expect(automaticPhoneFrame(frame, { width: 1280, height: 720 }, PHONE_SIZE)).toEqual({
      x: 360,
      // 0.5625 × 360, and (1280 − 405) / 2 above.
      y: 640,
      width: 112.5,
      height: 56.25,
      rotation: 15,
    });
  });

  it('uses each object’s own phone frame, groups’ members too, and the phone’s size', () => {
    const project = createEmptyProject();
    project.phone = { ...PHONE_SIZE };
    const placed = createShapeObject({ kind: 'rect' });
    placed.phoneFrame = { x: 10, y: 20, width: 300, height: 400, rotation: 0 };
    const member = createShapeObject({ kind: 'ellipse' });
    const group = createGroupObject([member]);
    project.scenes[0]!.slides[0]!.baseLayer.objects.push(placed, group);
    const view = phoneView(project);
    expect(view.stage).toEqual({ width: 720, height: 1280 });
    const [shown, shownGroup] = view.scenes[0]!.slides[0]!.baseLayer.objects;
    expect(shown!.frame).toEqual(placed.phoneFrame);
    expect(shownGroup!.type === 'group' && shownGroup.children[0]!.frame).toEqual(
      automaticPhoneFrame(member.frame, project.stage, PHONE_SIZE),
    );
    // The course itself is left as it was.
    expect(project.scenes[0]!.slides[0]!.baseLayer.objects[0]!.frame).toEqual(placed.frame);
  });
});

describe('the phone layout in the saved format', () => {
  it('is turned on and off; objects keep their phone frames', () => {
    const project = createEmptyProject();
    const shape = createShapeObject({ kind: 'rect' });
    project.scenes[0]!.slides[0]!.baseLayer.objects.push(shape);
    const history = createHistory(project, { validate: true });
    history.execute('project.setPhone', { phone: { ...PHONE_SIZE } });
    history.execute('object.update', {
      objectId: shape.id,
      changes: { phoneFrame: { x: 1, y: 2, width: 3, height: 4, rotation: 0 } },
    });
    history.execute('project.setPhone', { phone: null });
    expect(history.project.phone).toBeNull();
    expect(history.project.scenes[0]!.slides[0]!.baseLayer.objects[0]!.phoneFrame).toEqual({
      x: 1,
      y: 2,
      width: 3,
      height: 4,
      rotation: 0,
    });
    expect(() =>
      history.execute('project.setPhone', { phone: { width: 0, height: 10 } }),
    ).toThrow();
  });

  it('an older course has none, and its objects are unplaced (migration 45 to 46)', () => {
    const project = createEmptyProject();
    project.scenes[0]!.slides[0]!.baseLayer.objects.push(createShapeObject({ kind: 'rect' }));
    const old = JSON.parse(JSON.stringify({ ...project, formatVersion: 45 })) as {
      phone?: unknown;
      scenes: { slides: { baseLayer: { objects: Record<string, unknown>[] } }[] }[];
    };
    delete old.phone;
    delete old.scenes[0]!.slides[0]!.baseLayer.objects[0]!['phoneFrame'];
    const migrated = parseProject(migrateToCurrent(old));
    expect(migrated.phone).toBeNull();
    expect(migrated.scenes[0]!.slides[0]!.baseLayer.objects[0]!.phoneFrame).toBeNull();
  });
});
