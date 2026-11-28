# B35: empty panels that say what to do

**From the interface review (N4), planned by Luke for alpha 8 (2026-11-28):** guide new authors.

## What

Every panel that can be empty says what belongs there and what to do next, with a button when one action is the obvious next step (`components/EmptyState.tsx`, `data-testid="empty-state"`). Each message keeps its old first sentence and adds to it.

| Where                                             | Says                                             | Button                              |
| ------------------------------------------------- | ------------------------------------------------ | ----------------------------------- |
| Format, nothing selected                          | how to select: on the slide, or its timeline row | —                                   |
| Triggers, none on the slide                       | what triggers are for; choose New trigger        | — (New trigger is just above)       |
| Timeline, no objects                              | add from the Insert tab; each gets a row         | Open the Insert Tab                 |
| States, not one object selected                   | what states are: pointed at, selected, your own  | —                                   |
| Captions, no sound or video selected              | how to select one                                | —                                   |
| Media, nothing imported                           | what is kept there                               | Import Media…                       |
| Slide Layers, only the base layer                 | what a layer is for; choose New layer            | — (New layer is just above)         |
| Question Banks, none                              | what a bank is                                   | — (New Question Bank is just below) |
| Variables, none                                   | what a variable remembers; choose Add variable   | —                                   |
| A scene with no slides                            | —                                                | New Slide                           |
| No slides at all (stage; Timeline, States, Notes) | —                                                | New Slide                           |

**Found by looking:** on the timeline the message sat in the names' 170-pixel column, ran off the panel and hid its button. It now spans both columns, and with no rows the playhead's line stops at the ruler instead of running through it.

## Done when

- [x] Each empty panel's message and button are tested, and each button does its next step (e2e `empty-panels.spec.ts`).
