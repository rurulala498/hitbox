<div align="center">
  <img src="assets/hitbox-logo.png" alt="HITBOX" width="720" />

  <p><strong>MINIMAL NEON ARCADE</strong></p>
  <p>바디는 맞히고, 본체는 피한다.</p>
</div>

## HITBOX

HITBOX는 HTML5 Canvas와 Vanilla JavaScript로 제작한 미니멀 네온 아케이드 게임입니다. 플레이어는 Cyan BODY를 움직여 공격선을 흡수하고, 마우스로 Yellow CORE를 배치해 위험선에서 보호해야 합니다.

## 온라인 플레이

[GitHub Pages에서 HITBOX 플레이](https://rurulala498.github.io/hitbox/)

## 플레이 방법

- `WASD` 또는 방향키: BODY 이동
- 마우스 또는 터치: CORE 방향과 거리 조작
- `Esc`: 일시정지 및 재개
- `M`: SFX 음소거 및 해제

붉은 Target Line 위로 BODY를 옮기되, CORE는 공격선에 닿지 않도록 배치하세요. 모든 공격을 BODY로 흡수하면 `FULL ABSORB` 보너스를 얻습니다.

## 주요 기능

- BODY / CORE 이중 조작 시스템
- 해답 검증을 포함한 Wave Generator
- FIXED, SWEEP, TRACKING LOCK, FLASH MEMORY 공격 패턴
- 5 Wave 단위 Challenge Wave
- Multi Hit 및 FULL ABSORB Risk / Reward
- Score, Life, Wave, Game Over
- LocalStorage 기반 Best Score와 Ranking
- Interactive Tutorial
- Canvas 기반 Minimal Neon Arcade Rendering
- Web Audio API 기반 Procedural SFX
- Keyboard, Mouse, Touch 입력
- 반응형 UI와 DPR Canvas 지원

## 로컬 실행

별도 빌드나 패키지 설치가 필요하지 않습니다. 프로젝트 루트에서 정적 HTTP 서버를 실행하세요.

```bash
python -m http.server 8767
```

브라우저에서 다음 주소를 엽니다.

```text
http://127.0.0.1:8767/
```

브라우저의 자동 재생 정책에 따라 SFX는 게임 시작 등 사용자 입력 이후 활성화됩니다.

## 프로젝트 구조

```text
hitbox/
├─ assets/
│  └─ hitbox-logo.png
├─ src/
│  ├─ attackPatterns.js
│  ├─ audio.js
│  ├─ collision.js
│  ├─ config.js
│  ├─ effects.js
│  ├─ game.js
│  ├─ geometry.js
│  ├─ input.js
│  ├─ ranking.js
│  ├─ renderer.js
│  ├─ state.js
│  ├─ tutorial.js
│  ├─ ui.js
│  └─ waveGenerator.js
├─ index.html
└─ style.css
```

## 기술 구성

- HTML5 Canvas 2D
- Vanilla JavaScript
- CSS
- Web Audio API
- LocalStorage

런타임 프레임워크나 외부 게임 엔진을 사용하지 않습니다.

## 개발 상태

현재 버전에는 다음 단계까지 반영되어 있습니다.

- Visual Quality Polish — `step-8b1-visual-polish`
- Sound Quality Polish — `step-8b2-sound-polish`

각 주요 개발 단계는 Git Tag로 보존되어 있습니다.
