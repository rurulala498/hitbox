# HITBOX Baseline

- Baseline date: 2026-08-25 (Asia/Seoul)
- Purpose: Preserve the current working game as the reference point before staged upgrades.

## Current project structure

- `index.html`: Entire HTML5 Canvas game, including markup, styles, and Vanilla JavaScript.
- `README.md`: Existing short project description (preserved unchanged).
- `BASELINE.md`: This baseline development record.

## Implemented game systems

- Canvas initialization and requestAnimationFrame game loop
- Title, playing, paused, ranking, and game-over screens
- Keyboard-controlled Body and mouse/touch-controlled Core placement
- Wave difficulty configuration and solvable threat generation
- Enemy approach, target lines, firing, and hit resolution
- Body/Core collision checks, score, Life, and Wave progression
- Hit stop, shake, flash, squash, ghost-line, warning, and popup effects
- LocalStorage best score and ranking storage with an in-memory fallback

## Run

Open `index.html` in a modern browser, or serve this directory with any static HTTP server and open its local URL. No build step or external package is required.

## Git baseline

- Commit message: `chore: baseline before HITBOX upgrade`
- Tag: `baseline-before-upgrade`

The next stage is expected to introduce code structuring while preserving all baseline behavior.
