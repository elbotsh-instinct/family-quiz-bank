# Changelog

Newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versions are `9.x`. The build number is the same number with the dot removed (`9.29` becomes `929`), and it must always grow.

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
