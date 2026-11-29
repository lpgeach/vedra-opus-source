# B42: version history

**Luke, 2026-11-29:** "App folder, last 20": a copy at each save in Vedra Opus's own folder on the computer, the last 20 per project; the project file is unchanged and versions do not travel with it.

## Keeping versions

- Each **Save** and **Save As** of a project, once its file is written, copies that file to `<user data>/versions/<project id>/<saved at>.vedraopus` (the time in UTC, safe for a file name). The newest 20 are kept; older ones are deleted.
- By **project id**, which stays the same across saves and Save As: a project saved under a new name keeps its history. A copy made from a template or a version gets a new id, so it starts its own.
- A copy that fails (a full disk) does not fail the save: the save is done, and the version is skipped.
- **Nothing leaves the computer.** The folder is the app's own, beside its settings.

## Seeing and bringing one back

- **File → Version History…** and **Version History…** in the File panel's Project column open a window listing the open project's versions, newest first: when each was saved ("Today, 14:32", "28 Nov 2026, 09:10") and its size.
- **Open a Copy** opens that version as a new, unsaved project (as a template opens), so the project already open is never overwritten. The author saves it where they like, or copies what they need from it.
- With no versions yet: "No versions yet. Each time you save, a copy is kept here."
- The window says where versions are kept and for how long: "Kept on this computer each time you save: the last 20."

## Calls

`versions:list` (the open project's), `versions:open` (by its file name, checked against the list). Main owns the folder (`main/project/versions.ts`).

## Not in this package

- Comparing two versions.
- Keeping versions of autosaves (only saves count).
- A setting for how many to keep.

## Done when

- [x] Saves keep versions, at most 20, oldest deleted first; Save As keeps the history (unit `versions.test.ts`).
- [x] The window lists them, and Open a Copy opens one as an unsaved copy with its own content (e2e `version-history.spec.ts`).
