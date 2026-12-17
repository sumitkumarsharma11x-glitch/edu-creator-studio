# Known limitations after Phase 0

Phase 0 repairs the startup crash, PNG export size and logo timing. It does not fix these.

## Layout
- Cinematic, Vibrant, Classroom and Minimal do not fit 16:9 or 1:1. In 16:9 the options and later stages are off the canvas. In 1:1 some options and the explanation and facts are cut off. Use these templates in 9:16, or use Exam Sheet.
- Exam Sheet 16:9 does not show the brief or the extra facts.
- Long text is cut off at a fixed number of lines without a warning.
- Classroom: the letter inside the correct option's circle is invisible.

## Export
- PNG only. No JPG, PDF, PPTX, ZIP or MP4.
- Reveal animations and the timer affect the on-screen preview only.
- "Generate all 4" starts four downloads. Some browsers ask for permission or block them.
- The uploaded logo appears only in the Exam Sheet template.

## Import and interface
- "Import CSV" loads a text file into the paste box. It does not read CSV columns.
- Pasted questions that are incomplete are not added to the bank.
- The sidebar items (Question Bank, Brand Profile, Settings) do nothing.
- On phones the preview is far below the form.

## Data
- Data is stored only in this browser. There is no backup button.
- The open form is not autosaved.
- A logo cannot be removed in the app, and Reset does not clear it or the banner fields.
- "Save brand profile" also stores a copy of the logo, so a large logo can exceed browser storage.
- Damaged saved data (invalid JSON) can still stop the app from starting.

## Testing
- Tested in headless Chromium only. Safari, iPhone, Android devices and Firefox are untested.