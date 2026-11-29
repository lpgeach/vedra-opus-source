/**
 * Undo steps in words, for the title bar's list of recent steps (B23). A step is named by its
 * command ("object.update") or, for a gesture such as a drag, by the words it began with
 * ("Move"). Every command has words here: a new one fails to compile until it does.
 */
import type { CommandName } from '@vedraopus/model';

const COMMAND_WORDS: Record<CommandName, string> = {
  'project.rename': 'Rename the course',
  'project.setStageSize': 'Change the stage size',
  'project.setTracking': 'Change tracking',
  'project.setPlayer': 'Change the player',
  'project.translate': 'Bring in a translation',
  'project.setPublishSettings': 'Change publish settings',
  'project.updateTheme': 'Change the theme',
  'asset.add': 'Add media',
  'scene.add': 'Add a scene',
  'bank.add': 'Add a question bank',
  'bank.remove': 'Delete a question bank',
  'bank.rename': 'Rename a question bank',
  'slide.setResult': 'Change a result slide',
  'slide.setDraw': 'Change drawn questions',
  'scene.remove': 'Delete a scene',
  'scene.rename': 'Rename a scene',
  'scene.move': 'Move a scene',
  'slide.add': 'Add a slide',
  'slides.import': 'Import slides',
  'slide.remove': 'Delete a slide',
  'slide.rename': 'Rename a slide',
  'slide.setQuestion': 'Change a question',
  'slide.setNotes': 'Change notes',
  'slide.setProperties': 'Change slide properties',
  'slide.move': 'Move a slide',
  'master.add': 'Add a slide master',
  'master.remove': 'Delete a slide master',
  'master.rename': 'Rename a slide master',
  'layout.add': 'Add a layout',
  'layout.remove': 'Delete a layout',
  'layout.rename': 'Rename a layout',
  'slide.setLayout': 'Change a slide’s layout',
  'trigger.add': 'Add a trigger',
  'trigger.update': 'Change a trigger',
  'trigger.remove': 'Delete a trigger',
  'trigger.move': 'Move a trigger',
  'variable.add': 'Add a variable',
  'variable.update': 'Change a variable',
  'variable.remove': 'Delete a variable',
  'layer.add': 'Add a layer',
  'layer.remove': 'Delete a layer',
  'layer.rename': 'Rename a layer',
  'layer.move': 'Move a layer',
  'layer.setProperties': 'Change layer properties',
  'layer.setDuration': 'Change the timeline’s length',
  'cuePoint.add': 'Add a cue point',
  'cuePoint.update': 'Move a cue point',
  'cuePoint.remove': 'Delete a cue point',
  'object.add': 'Add an object',
  'object.remove': 'Delete an object',
  'object.update': 'Change an object',
  'state.add': 'Add a state',
  'state.remove': 'Delete a state',
  'state.update': 'Change a state',
  'object.reorder': 'Change the order',
  'object.rename': 'Rename an object',
  'object.group': 'Group',
  'object.ungroup': 'Ungroup',
};

/** A step's label in words: a command's words, or a gesture's own. */
export function stepWords(label: string): string {
  return (COMMAND_WORDS as Record<string, string>)[label] ?? label;
}
