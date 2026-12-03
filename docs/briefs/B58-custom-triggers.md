# B58: custom triggers

**A tester, 2026-12-01:** custom triggers "with placeholders for the objects and targets that could be reused and updated … Define once … Use anywhere … pick the actual objects and targets for each placeholder from dropdowns … Update everywhere. The trigger stays linked to its master definition", from existing actions or JavaScript (compared with Godot's exported variables). Luke, 2026-12-01: "yes, full version", which changes how triggers work (plan §5). Alpha 10.

## What

- **Triggers panel → Custom Triggers (n)** opens the course's custom triggers.
- **New from Triggers…** makes one from triggers on the slide: their actions, conditions and otherwises, in order, are its steps; each object, variable, slide or layer they name becomes a slot named after it ("Rectangle", "Score"). Their events are not part of it: each use has its own.
- **New JavaScript Trigger** makes one whose step is a script, with an Object slot to start; its slots can be added, renamed, removed and given a kind (object, variable, slide or layer). The script reaches them with `player.slot(name)` and `player.slotVar(name)` (docs/player-api.md).
- Each custom trigger shows its name and slots (renamed in place), its steps ("Change {Target} to Normal"; a script step edited in place), how many triggers use it, and **Delete…**, which says its uses go too.
- **New trigger → Action → Custom triggers** lists them; choosing one shows a list for each slot (the slide's objects or layers, the course's variables or slides). The sentence: "Run "Reveal" with Target as Rectangle when the learner clicks Button".
- **Linked:** a use runs the custom trigger as it is when it runs, so a change to it changes every use, each keeping what it chose.

## How

- **Format 50:** the project's `triggerTemplates` (up to 100): an id, a name, `slots` (id, name, kind; up to 20) and `steps` (action, conditions, otherwise; 1 to 20; none runs a custom trigger). A step names a slot by the slot's id wherever an id goes, so steps are ordinary actions. A use is the action `runTemplate` (template id, slot id → chosen id). Migration 49 → 50 adds an empty list; legacy fixture `v49-two-slides`.
- **Model:** `fillTemplate` (a use's steps), `templateFromTriggers`; commands `template.add`, `template.update`, `template.remove` (with the triggers using it, as removing a motion path removes the triggers that run it). A use's references are its template and its slots' values: deleting an object a use chose removes that trigger, as for any trigger; duplicating a slide renews them. Loading checks each use: its template, each slot filled with something of its kind on its slide, and its filled steps as any trigger's actions. Template and slot ids are the project's like any other.
- **Engine:** `runTemplate` runs the filled steps in order: conditions, then the action or the otherwise; a jump ends them; a script step gets its slots.
- **Not part of it:** Import Slides leaves out triggers that run a custom trigger the course does not have (listed in what was left behind). A step's state, path or emphasis is the one named when it was made, so a use's object needs one by that id (the load check says when it has not).

## Done when

- [x] Steps filled per use; one custom trigger used by two buttons with different boxes; a change reaching both; a script step reaching its object and variable; the load checks; the commands, with uses removed and ids taken; made from triggers, with slots named after what they named (`templates.test.ts`, `describe.test.ts`).
- [x] Made from a trigger, its slot renamed, used on another button with another rectangle, each button revealing its own in Preview; counted; a JavaScript one; deleted with its use (`custom-triggers.spec.ts`).
