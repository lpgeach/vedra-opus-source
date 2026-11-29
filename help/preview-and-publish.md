# Preview and publish

[Help contents](README.md)

**Preview** plays the course as learners will see it, without leaving the editor. **Publish** makes the finished course: a web page, or a package for a learning management system (LMS). The course can also be exported as a video or a printed handout.

## Preview

**Preview**, at the top right of the window, plays the course in a window of its own. The arrow beside it chooses what to play:

- **This Slide**;
- **This Scene**;
- **Entire Project**, from the start.

![The demo course in Preview](images/preview.png)

At the top of the Preview window:

- **Replay** starts again.
- **Edit** closes Preview and opens, in the editor, the slide you were watching.
- **Close.**

Preview plays everything a published course does: triggers, variables, layers, sound, video, quizzes, the player and its tabs, and JavaScript. Two exceptions:

- **Web addresses in web objects** are not loaded: a placeholder offers **Open in browser**. See [Interactive objects](interactive-objects.md#web-objects).
- **No LMS** is connected, so tracking is not sent anywhere.

## Tracking

**Design → Tracking** decides when the course counts as finished, what the LMS is told, and what happens when a learner comes back. It matters only for a course published for an LMS.

![The Tracking dialog](images/tracking-dialog.png)

- **The course is complete when:**
  - **Every slide has been seen**;
  - **This many slides have been seen**;
  - **Only when a trigger completes it** (with the trigger **Complete the course**);
  - **The learner reaches a result slide, passing or failing by it**: choose the result slide. Its score is sent to the LMS. See [Quizzes](quizzes.md#result-slides).

  A **Complete the course** trigger completes it in every case.

- **Tell the LMS the course is:** **Completed, or incomplete**; **Passed, or incomplete**; **Passed, or failed**; or **Completed, or failed**. Ask your LMS's administrator which it expects.
- **When a learner comes back:** **Ask whether to continue**, **Always continue where they left off**, or **Always start from the beginning**.

A learner's place, the slides they have seen, their answers and the course's variables are saved with the LMS, so a course they leave can carry on where they were. A completion they have earned is never taken away by coming back.

## Publishing

**Publish** opens the Publish dialog.

![The Publish dialog](images/publish-dialog.png)

1. **Publish to:**
   - **Web:** a course for any web server, or to open from a folder;
   - **SCORM 1.2** and **SCORM 2004** (choose the **Edition**: 2nd, 3rd or 4th): for most LMSs;
   - **xAPI:** for an LMS or a learning record store (LRS) that uses xAPI (Tin Can);
   - **cmi5:** for an LMS that uses cmi5.
2. **Course title** and **Description:** what the LMS shows.
3. For an LMS: an **Identifier** and **Version** for the package, and **Tell the LMS the course is** (as in Tracking).
4. **Output:** a **Folder**, or a **Zip file** (what an LMS usually wants to upload).
5. **Choose folder…**, then **Publish**.

**When it is done,** the dialog says where the course is. For **Web**, open its `index.html` in a browser to try it.

**What is in it:** the course's own page, its player, and its media. Nothing is fetched from elsewhere, so it works offline and on closed networks. Every course carries the notices of the code and media it ships (`THIRD-PARTY-NOTICES.txt`).

**Where data goes:** a published course talks only to the LMS or LRS it is launched from, and only to report the learner's progress. Web objects you add, and links, are the only other things it opens.

**Before you publish,** the [accessibility checker](accessibility.md) lists anything that would keep some learners out.

## Video

**File → Export Video…** plays the course straight through into a video, as a WebM file: each slide's timeline in order, with its sound.

Branches, questions and clicks are not taken, so a video suits a linear course, a walkthrough, or a preview to send people.

## Handout

**File → Export Handout…** makes a document of the course's slides, to print or send:

- **Layout:** **One slide a page, with its notes**, or **Three slides a page, with lines for notes**;
- **Slides:** **All slides**, or **This scene only**;
- **Export PDF…** or **Export Word…**.

## Review copies and comments

To have someone review the course without sending it anywhere:

1. **Publish → Publish to → Review copy (web, with comments)**, and send the folder (or a zip of it) to your reviewers.
2. They open the course in a browser and use **Comment** in its corner: their name, their comment on the slide they are on, **Add**. Their comments stay in their browser until they choose **Save Comments**, which saves them as a file to send back to you.
3. **File → Import Review Comments…** brings in the files you receive. Each comment shows in the bottom panel's **Comments** tab on its slide, with **Resolve** (and **Reopen**) and **Delete**. Importing the same file again adds nothing new.

Nothing is sent anywhere by Vedra Opus or by the review copy.

## Script and course data

- **File → Export Script…** saves a Word document of every slide's words on screen and its notes (the narration script): for reviewers, voice artists and subject experts.
- **File → Export Course Data…** saves a spreadsheet (CSV) with a row for every slide, object, trigger and variable.

## A phone layout

A course can have a second, portrait layout for phones:

1. **Design → Phone Layout** turns it on (720 × 1280).
2. Above the stage, **Desktop** and **Phone** switch between the two layouts. On the phone, move and resize objects to suit; the desktop layout does not change. Objects you have not placed sit where the phone puts them: the desktop slide, scaled to the phone's width.
3. **Reset Phone Layout** puts the slide's objects back where the phone puts them.

![The phone layout, the slide placed for a phone held upright](images/phone-layout.png)

Text keeps its size, so make text boxes the size you need on the phone. A published course shows the phone layout on a phone held upright (a window narrower than 700 pixels and taller than wide), and changes when it is turned.

## Next

- [Accessibility](accessibility.md)
- [Translation](translation.md)
