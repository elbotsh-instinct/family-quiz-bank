# Changelog

Newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versions are `9.x`. The build number is the same number with the dot removed (`9.38` becomes `938`), and it must always grow.

The question bank has its own version, written `vNNN` and taken from the `version` field of the `bank.json` that shipped with that build, with its item count beside it. Any entry that changes the bank names the bank version it carried, so the app history and the bank history can be read against each other. The two numbers are independent: the app version moves when the page changes, the bank version moves when questions change, and a bank publish does not create an app entry.

## [Unreleased]

- Repository state: app 9.52 (build 952); question bank v277, 3,511 items.
- Entries for builds 9.41 to 9.52 are not written here yet. They are not lost, and their absence is not a claim that nothing changed: the page moved from 9.40 to 9.52, and the bank from v93 (the last version this file names, in the 9.37 entry) to v277. The entries will be filled from the release notes of the builds themselves rather than reconstructed from the artifacts.


## [9.40] - 2026-12-05 (build 940)

### Fixed

- A half-downloaded page can no longer be saved or served: only a complete copy is kept, and a saved copy that is not whole is ignored. Nothing changes on screen when the copy is whole.
- If the app starts without its question bank, it now clears its own saved copy and asks for a fresh one once, instead of sitting blank.
- The question bank downloads on a slow connection: it gets a longer budget and one retry before giving up.
- The saved question bank is checked question by question now, so a bank of broken questions is refused and the built-in one plays instead of empty cells.

## [9.38] - 2026-12-05 (build 938)

### Changed

- A slow connection no longer looks like no connection. The update check waits longer and tries once more before giving up, and then says it could not check rather than saying the tablet is offline.
- In Settings, the image room now says it is still loading while the pack downloads, instead of saying it is not available yet, and the row updates itself when the pack arrives.

## [9.37] - 2026-12-05 (build 937)

### Added

- 21 new questions about transport: vehicles, the metro and the road (question bank v93, 1,884 questions).

### Changed

- The stylesheets now load in a fixed, numbered order that the build checks. If a file is missing from the order or sits in the wrong place, the build stops instead of shipping. Nothing changes on screen.

## [9.36] - 2026-12-05 (build 936)

### Changed

- Nothing changes on screen. The stylesheet that draws the settings screens is now named as the late layer, the one that has to load after the theme and play styles, which is what keeps those screens looking the way they do.

## [9.35] - 2026-12-05 (build 935)

### Changed

- Nothing changes on screen. The font declarations moved to the top of the stylesheet, so they are read before the rules that use them.

## [9.32] - 2026-12-05 (build 932)

### Fixed

- The hint button no longer appears on "who am I" questions or on questions where the team types the answer, where it could only ever do nothing.

## [9.31] - 2026-12-05 (build 931)

### Changed

- Small labels and headings take their letter spacing from the design again, instead of every element on the page being forced to normal spacing.

## [9.30] - 2026-12-05 (build 930)

### Changed

- Nothing changes on screen. This build only tidies the stylesheets: every colour, size and position stays as it was.

## [9.29] - 2026-12-05 (build 929)

### Changed

- Moved the last theme colours onto the design tokens. Nothing changes on screen.

## [9.28] - 2026-12-05 (build 928)

### Fixed

- Retried the image-room pack once when the first load failed, so the room no longer stayed drawn for the rest of the session.
- Fixed a startup error where the home screen asked for pictures before the picture module had loaded.

## [9.27] - 2026-12-05 (build 927)

### Fixed

- Made team names and scores readable on the emerald, matte and majlis themes.

## [9.26] - 2026-12-05 (build 926)

### Fixed

- Made team names and scores readable on the warm theme.

## [9.25] - 2026-12-05 (build 925)

### Added

- A device speed setting (auto, light, full) that drops blur and heavy shadows on slow tablets.

## [9.24] - 2026-12-05 (build 924)

### Changed

- On wide screens the picture in a picture question now sits beside the question text, so it can stay large.

## [9.23] - 2026-12-05 (build 923)

### Fixed

- A picture can no longer push the help buttons under the answer bar; it shrinks to fit instead.

## [9.22] - 2026-12-05 (build 922)

### Changed

- Raised the smallest text to 14 px across the screens.

## [9.21] - 2026-12-05 (build 921)

### Changed

- Reworded the credits screen and updated its list of photo sources.

## [9.20] - 2026-12-05 (build 920)

### Changed

- Internal stylesheet cleanup, with no intended change on screen.

---

Everything before 9.20 lives in the git history: `git log --oneline -- version.json` walks the version numbers, and `git log -p -- src` shows what changed in each one.
