/**
 * @eloquent/publish — bundling, manifests, LMS drivers (SCORM 1.2/2004, xAPI,
 * cmi5) and zip output.
 *
 * May import model, engine, render and player. See docs/PLAN.md P3.5 and P5.
 * Nothing here touches a disk: output goes through the caller's `write`.
 */
export { courseDataScript, indexHtml, publishWeb, PublishCancelled } from './web';
export type { PublishData, WebPublishOptions, WebPublishReport } from './web';
export { scopeProject } from './scope';
export type { PreviewScope } from './scope';
export { xapiActivityTypes, xapiVerbs } from './xapi-vocabulary';
export type { XapiVerb } from './xapi-vocabulary';
