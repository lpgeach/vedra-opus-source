/**
 * The course's words and data as files (docs/briefs/B41-script-data-review.md, part A): the
 * script's rows for a Word document, and the course data as a spreadsheet (CSV). Built here, from
 * the project and the Slide panel's own trigger sentences; main asks where and writes the file.
 */
import { slideTexts } from '@vedraopus/model';
import type { Project, SceneObject } from '@vedraopus/model';
import { OBJECT_KINDS } from './components/object-kinds';
import { describeTrigger, namesFor } from './triggers/describe';

export interface ScriptRow {
  number: number;
  title: string;
  scene: string;
  onScreen: string[];
  notes: string;
}

/** Every slide in the scenes, in course order, with its words on screen and its notes. */
export function scriptRows(project: Project): ScriptRow[] {
  const texts = slideTexts(project);
  let number = 0;
  return project.scenes.flatMap((scene) =>
    scene.slides.map((slide) => ({
      number: ++number,
      title: slide.title,
      scene: scene.title,
      onScreen: texts.get(slide.id)?.onScreen ?? [],
      notes: texts.get(slide.id)?.notes ?? '',
    })),
  );
}

const COLUMNS = [
  'Type',
  'Scene',
  'Slide number',
  'Slide',
  'Layer',
  'Name',
  'Kind',
  'Start (s)',
  'Length (s)',
  'Alt text',
  'Details',
];

/**
 * A cell as CSV: quoted when it must be, and never read as a formula. A spreadsheet runs a cell
 * starting with =, +, - or @, so those get a leading apostrophe.
 */
export function csvCell(value: string | number): string {
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Every slide, object (groups' members too), trigger and variable, a row each, as CSV. */
export function courseDataCsv(project: Project): string {
  const rows: (string | number)[][] = [COLUMNS];
  let number = 0;
  for (const scene of project.scenes) {
    for (const slide of scene.slides) {
      number += 1;
      const where = [scene.title, number, slide.title];
      rows.push([
        'Slide',
        ...where,
        '',
        slide.title,
        slide.question ? 'Question' : slide.result ? 'Result' : 'Slide',
        '',
        slide.baseLayer.timeline.duration,
        '',
        `${slide.triggers.length} triggers, ${slide.layers.length} layers`,
      ]);
      for (const layer of [slide.baseLayer, ...slide.layers]) {
        const layerName = layer === slide.baseLayer ? 'Base Layer' : layer.name;
        const visit = (objects: readonly SceneObject[], inGroup: string | null) => {
          for (const object of objects) {
            const end = object.timing.duration === 'untilEnd' ? null : object.timing.duration;
            rows.push([
              'Object',
              ...where,
              layerName,
              object.name,
              OBJECT_KINDS[object.type] ?? object.type,
              object.timing.start,
              end ?? 'Until the end',
              object.a11y.altText,
              inGroup ? `In ${inGroup}` : '',
            ]);
            if (object.type === 'group') visit(object.children, object.name);
          }
        };
        visit(layer.objects, null);
      }
      const names = namesFor(project, slide);
      for (const trigger of slide.triggers) {
        rows.push(['Trigger', ...where, '', '', '', '', '', '', describeTrigger(trigger, names)]);
      }
    }
  }
  for (const variable of project.variables) {
    rows.push([
      'Variable',
      '',
      '',
      '',
      '',
      variable.name,
      variable.type,
      '',
      '',
      '',
      `Starts as ${String(variable.default)}`,
    ]);
  }
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
