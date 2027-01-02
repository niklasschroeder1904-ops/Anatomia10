# Tests

They look at the app in a real browser (Playwright's Chromium), in all its languages, without the server of the accounts.

```sh
python3 -m http.server 8817 --bind 127.0.0.1 &       # in the folder of the repository
export NODE_PATH=$(npm root -g)                      # where Playwright is installed
python3 tests/texts.py                               # the translation files, without a browser
python3 tests/models.py                              # the 3D models, without a browser: the colours of the vessels, the files
node tests/pages.js small                            # 38 pages on a small phone; also: dark, pad
node tests/chips.js                                  # narrow labels on the smallest phones
node tests/questions.js                              # the questions of all lessons, topics, pictures and cases
node tests/asked.js                                  # is it seen what a "?" or a number in a picture means; ALL=1: each one in three sizes
node tests/lessons.js 5                              # plays five lessons in every language
node tests/order.js                                  # the sequences: what stands there after a wrong and a right answer
node tests/days.js                                   # when a card comes again, midnight, the streak when the clocks change or a clock was wrong, its saved days; flashcards, an empty exam
node tests/shop.js                                   # the shop: prices, what a purchase costs, the texts that name them
node tests/reminders.js                              # the words of the reminders, the countdown and the widget; how many come on a day
node tests/hint.js                                   # the learning time and what comes before iOS asks about notifications; one question a day at most
node tests/scenes.js                                 # the small films: a new level, a chest, the results, the padlock ...
node tests/chests.js                                 # the chests: their chances, what is in them on two devices, when they come, the pieces only they hold
node tests/goals.js                                  # the first steps, what is nearly reached, the week's goal, the plan for an exam, the start of a semester
node tests/prizes.js                                 # Taler for the places 1 to 5 of last week's leaderboards, with an answering server
node tests/sync.js                                   # one account on two or three devices, a progress moved by a file, a guest who signs in; lost and late answers, two tabs, a backup, no room, a broken progress; signing out, also on a slow line or without an answer
node tests/share.js                                  # the picture to share: it is drawn in every language, on every page that has the button
node tests/rewards.js                                # every page of chests, goals, prizes and sharing on two small phones, in every language
node tests/first.js                                  # the very first start: language, account, introduction and its gifts
node tests/account.js                                # a new account: the code from its mail (the server is played, no mail goes out); the links of the mails, taps on notifications, a session that ends or has run out
go run tests/mails.go                                # that mail, as the server makes it from supabase/mails
node tests/voice.js                                  # who says the names, also when they follow each other quickly
node tests/avatar.js                                 # the avatars: all clothes, and a drawing step that is left out
node tests/marks3d.js                                # what is marked on the 3D models; ALL=1: on every card
OLD=../older-version node tests/offline.js           # without a connection, and the update from an older version
node tests/ios-plans.js                              # no test: makes the plans of the iPhone app's tests anew
```

`LANGS=fr,it` tests only these languages, `WORDS=ui` asks for the words of the language itself in place of the Latin ones,
`PIC=folder` also saves pictures of the pages, `OK=1` also names what passed, `PORT` or `BASE` say where the app is served,
`ENGINE=webkit` takes Safari's engine where Playwright has it (`.github/workflows/safari-bilder.yml` does).

In the app `window.__anaTest` (set before it starts) opens the hooks the tests use: `__anaGo({ name })` shows a page,
`__anaQuiz(lessonId)` starts a lesson's questions, right answers carry `data-ok`, and texts without a translation are collected in
`__i18nMiss`. The small films only run with `__anaFlame` set too; `__scT` stops their clock at that second.
