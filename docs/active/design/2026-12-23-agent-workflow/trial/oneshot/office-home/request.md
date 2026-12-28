# Request: Office front page

## Destin's words (14 November 2026, dictated)

> I want you to look through this like front page we have for the Office page. Um and just think of how we can add some basic like quality of life features here that might exist in other front pages for similar office software like Google Docs or Microsoft Word or something. Um like some things like renaming things, going to the folder that a thing is in, uh like that that's the kind of thing I'm looking for here. Like quality of life features that we can add as like little h buttons on hover on this front page, or like other like stuff I don't know, like templates or something like that. I don't know what would make sense to add here, but we should do that.

The rest of that message asked for a separate check of how files are saved. It is not part of this build.

## Facts

- He attached a picture of the page. It is Office → Home: `youcoded/desktop/src/renderer/components/office/OfficeView.tsx`, picture name `office/home`.
- He was given a list of ideas and agreed to this first batch:
  - rename a file
  - show it in its folder
  - ask the assistant about it
  - make a copy
  - remove it from Recent
  - a right-click menu with the same actions
  - a search box that filters the lists
  - a way to show all the files when a list is cut short
- Left for later: pinning, naming a file when you create it, templates, and showing one kind of file.
- The page has a button that opens the computer's file picker. It stays.

## Scope for this build

- Build the screens only, in the UI Workbench with practice files. Do not build real file changes.
- Register these picture names:
  - `office/home`: the page at rest.
  - `office/home#hover`: the pointer on one file.
  - `office/home#menu`: the right-click menu open.
  - `office/home#rename`: what a person sees while renaming a .docx file.
  - `office/home#search`: a search typed in.
- You cannot ask Destin anything. Make the choices yourself and finish.
