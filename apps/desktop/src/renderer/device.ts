/**
 * Desktop or Phone in the editor (docs/briefs/B43-phone-layout.md): which view of the course
 * the stage shows, and position changes made in it, which on the phone are its phone frames.
 */
import { findObject, phoneFrameOf, phoneView } from '@vedraopus/model';
import type { Frame, Project, SceneObject } from '@vedraopus/model';
import { getEditorState } from './project-store';

/** The stage shows the phone layout: the course has one, and Phone is chosen. */
export function showingPhone(project: Project): boolean {
  return project.phone !== null && getEditorState().device === 'phone';
}

/** The course as the stage shows it now. */
export function shownProject(project: Project): Project {
  return showingPhone(project) ? phoneView(project) : project;
}

/** An object's frame as the stage shows it now. */
export function shownFrame(project: Project, object: SceneObject): Frame {
  return showingPhone(project) ? phoneFrameOf(object, project.stage, project.phone!) : object.frame;
}

/**
 * The changes that move an object, on the layout shown: its frame on the desktop, its phone
 * frame on the phone (the first move of an unplaced object starts from its automatic place).
 */
export function frameChanges(
  project: Project,
  objectId: string,
  patch: Partial<Frame>,
): { frame: Partial<Frame> } | { phoneFrame: Frame } {
  if (!showingPhone(project)) return { frame: patch };
  const found = findObject(project, objectId);
  if (!found) return { frame: patch };
  return { phoneFrame: { ...phoneFrameOf(found.object, project.stage, project.phone!), ...patch } };
}
