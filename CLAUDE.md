# Project notes

A three.js game built together with a child in 2nd grade (about 7–8 years old). His father
types for him. The father writes in English; anything meant for the child is in simple Turkish.

## Teaching is the point

The game is the vehicle; the child should learn something at each step. Weave it in, don't lecture.

- **One idea per step.** Each change introduces at most one concept, explained with something
  he can see on screen.
- **Ask him to predict before running.** "Hızı 8'den 16'ya çıkarırsak ne olur sence?" Then he
  checks. Being wrong is part of the fun.
- **Let him turn the knobs himself.** Numbers he may want to change (speed, size, colors,
  counts) live in `js/ayarlar.js` with Turkish names, so he can edit a value, refresh, and see
  the effect.
- **No eating humans.** His father ruled it out: divers freed from shark cages are carried back
  to their ship in the creature's mouth.
- **Math at his level**: addition and subtraction up to 100, counting by 2/5/10, intro to
  multiplication as repeated addition, comparing numbers, shapes, measuring, simple coordinates
  as "steps right / steps forward". Use these inside the game mechanics (scoring, puzzles,
  positions), not as quizzes bolted on.
- **Software ideas in kid words**: a variable is a labeled box holding a number; `if` is a
  rule ("eğer küp topa değerse, puan bir artar"); the game loop is the game asking "what changed?"
  many times per second; a bug is a mystery to solve like a detective; saving is the game
  remembering after the page closes; a commit is a save point for the code.
- **Algorithms when the game calls for them**: finding the nearest thing, sorting a high-score
  list, a path through a maze, random choices. Explain them as step-by-step recipes he could act
  out with toys.
- Child-facing text uses short sentences and everyday Turkish words. Separate notes for the
  father may be in English.

## Technical constraints

- Must run by opening `index.html` from disk (`file://`), with no web server and no internet.
  Browsers block ES module imports on `file://`, so every script is a classic `<script>` sharing
  globals, and three.js is vendored as r159, the last release with a classic build.
- `index.html?asama=N` starts at stage N, for trying out later stages.
- Persistent data goes through `Save` in `js/save.js` (localStorage with a game-specific key
  prefix).
- Git author for this repo is the personal address in `.git/config`; never use a work address.
  Commit at meaningful milestones.
