/**
 * The phone layout (docs/briefs/B43-phone-layout.md): the course as the phone shows it, for
 * everything that draws or plays a course, so the phone is drawn by the same code as the desktop.
 */
import type { Frame, Layer, Project, SceneObject, Slide } from './schema';

/** The size a phone layout starts at: portrait. */
export const PHONE_SIZE = { width: 720, height: 1280 } as const;

/**
 * Where an object not yet placed on the phone goes: its desktop frame scaled to the phone's
 * width and centred in its height.
 */
export function automaticPhoneFrame(
  frame: Frame,
  stage: { width: number; height: number },
  phone: { width: number; height: number },
): Frame {
  const scale = phone.width / stage.width;
  const top = (phone.height - stage.height * scale) / 2;
  const round = (value: number) => Math.round(value * 100) / 100;
  return {
    x: round(frame.x * scale),
    y: round(frame.y * scale + top),
    width: round(frame.width * scale),
    height: round(frame.height * scale),
    rotation: frame.rotation,
  };
}

/** An object's frame on the phone: its own, or its automatic place. */
export function phoneFrameOf(
  object: SceneObject,
  stage: { width: number; height: number },
  phone: { width: number; height: number },
): Frame {
  return object.phoneFrame ?? automaticPhoneFrame(object.frame, stage, phone);
}

/**
 * The course as the phone shows it: the phone's size for the stage, and each object at its
 * phone frame. The course itself when it has no phone layout.
 */
export function phoneView(project: Project): Project {
  const phone = project.phone;
  if (!phone) return project;
  const { stage } = project;
  const object = (each: SceneObject): SceneObject => {
    const moved = { ...each, frame: phoneFrameOf(each, stage, phone) } as SceneObject;
    return moved.type === 'group' ? { ...moved, children: moved.children.map(object) } : moved;
  };
  const layer = (each: Layer): Layer => ({ ...each, objects: each.objects.map(object) });
  const slide = (each: Slide): Slide => ({
    ...each,
    baseLayer: layer(each.baseLayer),
    layers: each.layers.map(layer),
  });
  return {
    ...project,
    stage: { width: phone.width, height: phone.height },
    scenes: project.scenes.map((scene) => ({ ...scene, slides: scene.slides.map(slide) })),
    banks: project.banks.map((bank) => ({ ...bank, slides: bank.slides.map(slide) })),
    masters: project.masters.map((master) => ({
      ...master,
      layer: layer(master.layer),
      layouts: master.layouts.map((layout) => ({ ...layout, layer: layer(layout.layer) })),
    })),
  };
}
