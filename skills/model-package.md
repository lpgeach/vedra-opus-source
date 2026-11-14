# The Model Package (`packages/model`)

Everything about what a project *is*: the saved format, validation, migrations, and (from P1.2) the commands that edit it. Pure TypeScript — no DOM, React, Node or Electron.

## Files

| File | Holds |
|---|---|
| `schema.ts` | The Zod schema for `project.json` and the TypeScript types inferred from it. `FORMAT_VERSION` lives here. |
| `factory.ts` | `createEmptyProject`, `createScene`, `createSlide`, `createLayer`, defaults. |
| `ids.ts` | `createId(prefix)` → `slide_k3x9…`. |
| `migrations.ts` | `migrateToCurrent(raw)`: upgrades any older format to the current one. |
| `validate.ts` | `parseProject(raw)` (migrate → schema → reference checks) and `serializeProject`. |
| `traverse.ts` | `allSlides`, `slideLayers`, `forEachObject` (walks into groups). |
| `errors.ts` | `ProjectValidationError` with `issues: { path, message }[]`. |

## Things that are true by design

- **Strict objects.** Unknown keys are an error. A load/save round trip never drops data.
- **Ids are unique across the whole project**, so a reference is just an id. The exception is state ids (`normal`, `hover`, …), which are names local to one object.
- **Every object has a `normal` state** and its `initialState` names one of its states.
- **Array order is meaning:** `layer.objects` is z-order back to front; `scene.slides` is course order; `slide.triggers` is evaluation order.
- **Triggers reference only their own slide's objects and layers**, plus project variables and any slide (for jumps).
- **Group children's frames are in stage units**, not relative to the group.
- **Assets are referenced by SHA-256 hash** and must have an entry in `project.assets`.
- `parseProject` is the only way untrusted data becomes a `Project`. Anything read from disk goes through it.

## Adding a new object type

1. Add `<name>ObjectSchema` in `schema.ts` using `...objectBase`, with `type: z.literal('<name>')` and a `props` object.
2. Add it to the `SceneObject` type union **and** the `sceneObjectSchema` union.
3. If it references assets, layers or variables, add the checks to `findReferenceIssues` in `validate.ts`.
4. Add it to a fixture and add tests.
5. This changes the saved format — follow the next section.

## Changing the saved format

Any change to what `project.json` can contain — a new field, a renamed field, a new object type, a new trigger action:

1. Bump `FORMAT_VERSION` in `schema.ts`.
2. Add `migrations[<old version>]` in `migrations.ts`. It receives untyped data and returns the next version's shape. For a purely additive change it fills in the new field's default (or returns the document unchanged if nothing needs filling). Never edit an existing migration.
3. Copy a current fixture into `fixtures/legacy/v<old>-<name>/` **before** updating fixtures, so the old shape is frozen. Never edit files under `fixtures/legacy/`.
4. Update `fixtures/projects/*` to the new shape.
5. `npm test` — `fixtures/fixtures.test.ts` checks that every legacy fixture still loads and every current fixture round-trips.

## Zod 4 notes

- Use `z.strictObject`, not `z.object`.
- Recursive schemas (`sceneObjectSchema`, `richTextNodeSchema`) are declared with `z.lazy` and an explicit `z.ZodType<T>` annotation, with the TypeScript type written by hand. Keep the hand-written type and the schema in step.
- Issue paths are arrays of keys; `formatPath` turns them into `scenes[0].slides[1].id`.
