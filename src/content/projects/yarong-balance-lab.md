---
title: Yarong Balance Lab
summary: "게임 경제를 설계하고 가상 플레이어의 성장을 시뮬레이션해, 원하는 플레이 시간에 맞는 설비 가격과 수익 설정을 자동으로 찾는 오픈소스 도구입니다."
tagline: "게임 경제 시뮬레이터 및 자동 밸런싱 도구"
category: Game Design
stage: live
year: 2026
private: false
technologies: [TypeScript, React, Vite, IndexedDB, Web Worker, Vitest, GitHub Actions]
highlights: [Game Design, Simulation, Optimization, Open Source]
playUrl: https://yarong.kr/yarong-balance-lab/
playLabel: 웹에서 실행하기
repository: https://github.com/Yarong-i/yarong-balance-lab
release: https://github.com/Yarong-i/yarong-balance-lab/releases/tag/v0.1.0
media:
  poster: /media/balance-lab/economy-graph.webp
  width: 1440
  height: 900
  note: "게임 경제 구조도 · v0.1.0 실제 화면(영어)"
  alt: "Yarong Balance Lab의 게임 디자인 화면(영어). 노점, 공방, 공장, 물류 허브 설비가 구매 조건 선으로 연결된 구조도와 오른쪽의 공방 설정 패널"
screens:
  - src: /media/balance-lab/quick-trial-demo.webp
    width: 1024
    height: 576
    caption: "1분 체험 과정 · 실제 화면(영어), 약 25초"
    alt: "1분 체험 과정(영어 화면). 첫 환생 79.57초 예제에서 목표 90초를 고르면 73개 가격 중 3개가 목표를 만족하고, 분류기 가격 480원에서 720원, 첫 환생 79.57초에서 89.57초로 바뀐 결과를 보여 준 뒤 자동 밸런싱 화면으로 이어진다"
  - src: /media/balance-lab/auto-balancing.webp
    width: 1440
    height: 900
    caption: "자동 밸런싱 · 바꿀 값과 목표 설정"
    alt: "자동 밸런싱 화면(영어). 분류기 첫 구매 가격을 240~960원, 10원 단위의 73개 값으로 바꿀 값으로 정하고, 첫 환생 시간을 목표로 넣은 모습"
  - src: /media/balance-lab/player-comparison.webp
    width: 1440
    height: 900
    caption: "플레이어 비교 · 성장 속도 비교"
    alt: "플레이어 비교 화면(영어). 일반 플레이어와 수익 2배 플레이어의 첫 환생 79.57초와 39.78초 등 주요 결과를 나란히 비교한 표"
---

2026년 12월 13일 v0.1.0을 공개했습니다. 개인 프로젝트이며, MIT 라이선스로 공개한 오픈소스입니다. 위 화면은 공개 저장소에 있는 v0.1.0의 실제 화면이며 영어로 표시되어 있습니다.

## 만들게 된 이유

로블록스 타이쿤 게임을 개발하면서 가장 어려웠던 부분 중 하나는 설비의 가격을 정하는 일이었습니다.

가격이 너무 낮으면 플레이어가 콘텐츠를 금방 소모하고, 너무 높으면 다음 설비를 구매하기까지 기다리는 시간이 길어져 지루함을 느낄 수 있었습니다.

적절한 가격을 고민하다가 원하는 플레이 시간을 먼저 정하고, 그 시간에 맞는 설비 가격을 역으로 계산할 수 있으면 좋겠다는 생각에서 시작했습니다.

## 주요 기능

- 설비와 구매 조건을 직접 연결하는 게임 경제 구조도
- 서로 다른 구매 방식을 가진 가상 플레이어 시뮬레이션
- 플레이어별 성장 속도 비교
- 가장 오래 기다리는 구간과 설비별 가격 영향 분석
- 원하는 결과에 맞는 설정값 자동 탐색
- 변경 전후 결과 비교

## 직접 체험하기

첫 환생까지 79.57초가 걸리는 게임이 있습니다. 첫 환생 시간을 약 90초로 조정하려면 설비 가격을 얼마로 설정해야 할까요? 아래는 앱의 1분 체험이 실제로 계산한 결과입니다.

| 항목 | 기존 | 추천 설정 |
|---|---|---|
| 분류기 가격 | 480원 | 720원 |
| 첫 환생 | 79.57초 | 89.57초 |

목표는 첫 환생 90초, 허용 범위 ±0.5초입니다. 분류기 가격을 240\~960원 사이에서 10원 단위로 바꾼 73개 조합을 모두 계산했고, 목표를 만족한 가격은 720원, 730원, 740원 3개였습니다. 그중 기존 가격에서 가장 적게 바뀌는 720원을 추천합니다.

이 결과는 앱에 들어 있는 폐품 공장 예제(일반 플레이어 1명, 정해진 구매 순서)에서 계산한 값입니다.

## 사용 방법

별도의 설치나 회원가입 없이 브라우저에서 사용할 수 있습니다. 프로젝트는 사용 중인 브라우저에 저장되며, JSON 파일로 내보내거나 가져올 수 있습니다. 화면은 한국어와 영어를 지원합니다.

<a class="btn btn-primary" href="https://yarong.kr/yarong-balance-lab/" target="_blank" rel="noopener">웹에서 실행하기 <span class="arrow" aria-hidden="true">↗</span></a>
