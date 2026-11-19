import { describe, expect, it } from 'vitest';
import {
  createBank,
  createDrawSlide,
  createEmptyProject,
  createHistory,
  createId,
  createQuestionSlide,
  createSlide,
  migrateToCurrent,
  parseProject,
  ProjectValidationError,
} from './index';
import type { Project, Trigger } from './index';

/** Lightbox slides (docs/briefs/P8.4-lightbox.md). */

const issues = (project: Project): string[] => {
  try {
    parseProject(JSON.parse(JSON.stringify(project)));
    return [];
  } catch (error) {
    if (error instanceof ProjectValidationError) return error.issues.map((issue) => issue.path);
    throw error;
  }
};

function opens(slideId: string, target: string): Trigger {
  return {
    id: createId('trigger'),
    owner: { kind: 'slide', id: slideId },
    event: { type: 'timelineEnd', layer: 'layer_x' },
    action: { type: 'openLightbox', slide: target, controls: true },
    conditions: null,
    otherwise: null,
    enabled: true,
  };
}

/** Two scene slides, a draw slide, and a bank with a question in it. */
function course() {
  const project = createEmptyProject();
  const one = project.scenes[0]!.slides[0]!;
  const two = createSlide('Two');
  const draw = createDrawSlide(null);
  const bank = createBank('Bank', project.stage);
  const banked = createQuestionSlide('trueFalse', project.stage);
  bank.slides.push(banked);
  project.banks.push(bank);
  draw.draw!.bank = bank.id;
  project.scenes[0]!.slides.push(two, draw);
  return { project, one, two, draw, banked };
}

describe('lightboxes in the model', () => {
  it('open scene slides only, never a draw slide or a bank question', () => {
    const { project, one, two, draw, banked } = course();
    const trigger = opens(one.id, two.id);
    trigger.event = { type: 'timelineEnd', layer: one.baseLayer.id };
    one.triggers.push(trigger);
    expect(issues(project)).toEqual([]);
    for (const target of [draw.id, banked.id, 'slide_gone']) {
      trigger.action = { type: 'openLightbox', slide: target, controls: false };
      expect(issues(project), target).toContain('scenes[0].slides[0].triggers[0].action.slide');
    }
    trigger.action = { type: 'closeLightbox' };
    expect(issues(project)).toEqual([]);

    project.player.tabs.custom = [
      { id: 'tab_box', label: 'Box', lightbox: { slide: draw.id, controls: false } },
    ];
    expect(issues(project)).toContain('player.tabs.custom[0].lightbox.slide');
    project.player.tabs.custom[0]!.lightbox = { slide: two.id, controls: true };
    expect(issues(project)).toEqual([]);
  });

  it('removing a slide removes the triggers that open it and frees the tab that opened it', () => {
    const { project, one, two } = course();
    const trigger = opens(one.id, two.id);
    trigger.event = { type: 'timelineEnd', layer: one.baseLayer.id };
    one.triggers.push(trigger);
    project.player.tabs.custom = [
      { id: 'tab_box', label: 'Box', lightbox: { slide: two.id, controls: false } },
    ];
    const history = createHistory(parseProject(JSON.parse(JSON.stringify(project))));
    history.execute('slide.remove', { slideId: two.id });
    expect(history.project.scenes[0]!.slides[0]!.triggers).toEqual([]);
    expect(history.project.player.tabs.custom[0]!.lightbox).toBeNull();
    expect(issues(history.project)).toEqual([]);
    history.undo();
    expect(history.project.player.tabs.custom[0]!.lightbox).toEqual({
      slide: two.id,
      controls: false,
    });
  });

  it('a slide that opens as a lightbox cannot be made a draw (found by the property test)', () => {
    const { project, two } = course();
    project.player.tabs.custom = [
      { id: 'tab_box', label: 'Box', lightbox: { slide: two.id, controls: false } },
    ];
    const history = createHistory(parseProject(JSON.parse(JSON.stringify(project))));
    const draw = { bank: null, count: 1, order: 'random' as const, locked: [] };
    expect(() => history.execute('slide.setDraw', { slideId: two.id, draw })).toThrow(
      'A slide that opens as a lightbox cannot be a draw',
    );
  });

  it('migrate from format 22: existing custom tabs run triggers', () => {
    const old = JSON.parse(JSON.stringify(createEmptyProject())) as Record<string, unknown>;
    old['formatVersion'] = 22;
    const tabs = (old['player'] as { tabs: { custom: unknown[] } }).tabs;
    tabs.custom = [{ id: 'tab_old', label: 'Old' }];
    const project = parseProject(migrateToCurrent(old));
    expect(project.player.tabs.custom).toEqual([{ id: 'tab_old', label: 'Old', lightbox: null }]);
  });
});
