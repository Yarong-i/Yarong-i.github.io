---
title: "Yarong Balance Lab — 목표 플레이 시간에서 설비 가격을 역산하는 게임 경제 도구"
kind: 개인 프로젝트 · 오픈소스(MIT) · 공개 운영 중
recordedAt: 2026-12-13
technologies: [TypeScript, React, Vite, IndexedDB, Web Worker, Vitest, GitHub Actions, ChatGPT, Claude Code]
goal: "원하는 플레이 시간을 먼저 정하고, 그 시간에 맞는 설비 가격을 계산으로 찾는 도구를 만들어 공개하는 것이 목표였습니다. 로블록스 타이쿤 게임의 설비 가격을 정하며 겪은 어려움에서 시작했습니다."
role: "아이디어와 개발 방향, 기능 요구사항, 게임 경제·자동 밸런싱 기획, 사용자 관점 검토, 계산 결과 검수, 공개 배포와 운영. 코드 대부분과 자동 테스트는 제 지시와 검토 아래 Claude Code가 작성했습니다."
current: "2026년 12월 13일 v0.1.0 공개, 웹에서 운영 중. 자동 테스트·독립 계산·브라우저 검사로 확인했지만, 출시된 게임의 실제 데이터와는 아직 비교하지 않았습니다."
---

## 프로젝트 개요

<dl>
  <div><dt>개발 형태</dt><dd>개인 프로젝트, 오픈소스(MIT)</dd></div>
  <div><dt>담당 역할</dt><dd><ul>
    <li>아이디어 발굴 및 개발 방향 결정</li>
    <li>기능 요구사항 정의</li>
    <li>게임 경제 및 자동 밸런싱 기능 기획</li>
    <li>사용자 관점의 기능 검토</li>
    <li>계산 결과 검수 및 개선 방향 결정</li>
    <li>공개 배포와 프로젝트 운영</li>
  </ul></dd></div>
  <div><dt>AI 활용 범위</dt><dd><ul>
    <li>ChatGPT: 설계, 기술 조사, 계산 검토</li>
    <li>Claude Code: 대부분의 코드 구현, 자동화 테스트 작성, 결함 수정</li>
  </ul></dd></div>
</dl>

모든 코드를 제가 직접 작성하거나 모든 테스트를 직접 수행하지는 않았습니다. 무엇을 만들지와 결과가 맞는지를 판단하는 일은 제가 맡았고, 아래 사례는 그 판단과 검증 과정입니다.

## 기획 사례 1. 목표 시간 기반 자동 밸런싱

<dl>
  <div><dt>문제</dt><dd>원하는 게임 진행 시간을 맞추려면 설비 가격을 바꾸고 다시 확인하는 일을 여러 번 반복해야 했습니다.</dd></div>
  <div><dt>설계</dt><dd>목표 시간과 바꿀 수 있는 가격 범위를 입력하면, 조건을 만족하는 가격 조합을 찾아 주도록 기획했습니다. 목표를 만족하는 후보가 여러 개이면 기존 설정에서 가장 적게 바뀌는 값을 추천합니다.</dd></div>
  <div><dt>검증</dt><dd>폐품 공장 예제에서 목표를 첫 환생 90초(±0.5초)로 두고, 분류기 가격 240~960원(10원 단위)의 73개 조합을 모두 계산했습니다. 목표를 만족한 후보는 720원, 730원, 740원 3개였고 그중 720원을 추천했습니다.</dd></div>
  <div><dt>결과</dt><dd>분류기 480원 → 720원, 첫 환생 79.57초 → 89.57초</dd></div>
</dl>

| 항목 | 변경 전 | 변경 후 |
|---|---|---|
| 분류기 가격 | 480원 | 720원 |
| 첫 환생 | 79.57초 | 89.57초 |

이 결과는 제가 정한 탐색 범위(분류기 가격 하나, 240\~960원, 10원 단위) 안에서 확인한 것입니다. 범위 밖의 가격이나 다른 설비의 변경은 계산하지 않았습니다.

<figure>
  <img src="/media/balance-lab/before-after.webp" alt="변경 전후 화면(영어). 분류기 480원에서 720원, 첫 환생 79.57초에서 89.57초로 바뀐 결과와 단계별 시간 그래프" width="1440" height="900" loading="lazy" decoding="async" />
  <figcaption>변경 전후 비교 · v0.1.0 실제 화면(영어)</figcaption>
</figure>

## 기획 사례 2. 가격 인하가 오히려 성장을 늦춘 사례

분기형 경제 예제에서 설비 가격을 바꿨을 때 구매 순서와 진행 시간이 어떻게 달라지는지 분석했습니다. 아래는 살 수 있으면 바로 사는 즉시 구매 전략의 결과입니다.

| 노점 가격 | 첫 환생까지 | 예제와 비교 |
|---|---|---|
| 15원 (예제) | 1,969.28초 | — |
| 13.5원 (10% 인하) | 1,970.12초 | 0.83초 늦어짐 |
| 16.5원 (10% 인상) | 1,964.67초 | 4.62초 빨라짐 |

노점 가격을 10% 내리자 24번째 구매부터 순서가 달라졌고, 첫 환생까지의 구매 횟수가 111회에서 112회로 늘었습니다. 노점은 레벨마다 초당 1원, 공방은 초당 12원을 더합니다. 노점이 싸지면 살 수 있는 순간이 더 자주 오고, 이 전략은 살 수 있는 것을 바로 사기 때문에 저렴한 노점을 더 사느라 효율이 높은 공방의 구매가 늦어집니다.

가격을 내리면 진행이 빨라진다는 직관이 항상 맞지는 않다는 점을 보여 주는 사례라서, 가격 영향 분석에 "구매 순서 바뀜" 표시와 순서가 갈라지는 지점을 보여 주는 기능을 두었습니다.

이 결과는 분기형 경제 예제와 즉시 구매 전략이라는 특정 시뮬레이션 조건에서 관찰한 것입니다. 실제 사용자의 행동이나 출시된 게임에서 측정한 결과가 아니며, 구매 방식이나 다른 수치가 바뀌면 방향이 달라질 수 있습니다.

<figure>
  <img src="/media/balance-lab/price-impact.webp" alt="가격 영향 분석 화면(영어). 분기형 경제 예제에서 설비별로 가격을 10% 내렸을 때의 첫 환생 시간 변화 표. 노점은 0.83초 늦어지고 구매 순서가 바뀌었다고 표시된다" width="1440" height="900" loading="lazy" decoding="async" />
  <figcaption>가격 영향 분석 · v0.1.0 실제 화면(영어)</figcaption>
</figure>

## QA 검증 사례

공개 전후에 발견한 결함을 증상, 재현 조건, 기대 결과와 실제 결과, 원인, 개선, 재검증 순서로 기록했습니다. 수치는 저장소의 [공개 전 검수 보고서(RELEASE_AUDIT.md)](https://github.com/Yarong-i/yarong-balance-lab/blob/v0.1.0/docs/RELEASE_AUDIT.md)와 커밋에 남은 값입니다.

### CASE 01. 저장 완료 표시 이후 데이터 유실

<dl>
  <div><dt>증상</dt><dd>추천 설정을 적용하고 "저장됨" 표시를 확인한 뒤 새로고침했는데, 적용 전 설정으로 돌아가는 경우가 있었습니다.</dd></div>
  <div><dt>발견 경위</dt><dd>브라우저 자동 검증 11회 중 1회 실패. 우연한 테스트 문제로 넘기지 않고 원인을 추적했습니다.</dd></div>
  <div><dt>기대 결과</dt><dd>"저장됨" 표시 이후 새로고침하면 최신 설정이 유지되어야 합니다.</dd></div>
  <div><dt>실제 결과</dt><dd>변경 전 데이터가 복원되는 경우가 발생했습니다.</dd></div>
  <div><dt>원인</dt><dd>300ms 저장 지연 동안 화면에 이전 변경의 "저장됨" 표시가 그대로 남아 있었고, 페이지를 떠날 때 최신 데이터의 저장이 늦게 시작되었습니다.</dd></div>
  <div><dt>재현</dt><dd>CPU를 8배 느리게 한 환경에서 수정 전 코드로 10회 중 5회 유실</dd></div>
  <div><dt>개선</dt><dd>최신 변경 상태와 저장 완료 상태를 구분하고, 관련 데이터를 하나의 트랜잭션으로 저장하도록 통합했습니다. 대기 시간을 늘리거나 실패를 무시하는 방식은 쓰지 않았습니다.</dd></div>
  <div><dt>재검증</dt><dd>"저장됨" 표시 후 새로고침: 일반 환경 30/30, CPU 8배 느린 환경 30/30 통과. 같은 검사를 수정 전 코드에서 실행하면 실패해, 검사가 이 결함을 잡는다는 것도 확인했습니다.</dd></div>
  <div><dt>한계</dt><dd>"저장 중"일 때 페이지를 강제로 닫는 경우까지 완전한 데이터 보존을 보장하지는 않습니다.</dd></div>
  <div><dt>근거</dt><dd><a class="text-link" href="https://github.com/Yarong-i/yarong-balance-lab/commit/adfdbf7">커밋 adfdbf7</a>, <a class="text-link" href="https://github.com/Yarong-i/yarong-balance-lab/blob/v0.1.0/tests/save-pipeline.test.ts">tests/save-pipeline.test.ts</a>, <a class="text-link" href="https://github.com/Yarong-i/yarong-balance-lab/blob/v0.1.0/e2e/save.mjs">e2e/save.mjs</a></dd></div>
</dl>

### CASE 02. 자동 밸런싱 중단 버튼 반응 지연

<dl>
  <div><dt>증상</dt><dd>큰 범위의 자동 밸런싱을 실행하는 중에 [중단]을 눌러도 제때 멈추지 않았습니다. 간헐적으로 실패하던 브라우저 자동 검증의 원인이기도 했습니다.</dd></div>
  <div><dt>원인</dt><dd>진행률이 갱신될 때마다(초당 약 10회) 화면의 변수 표가 범위의 모든 값, 약 90만 개를 다시 만들고 정렬했습니다. 그동안 화면이 클릭을 처리하지 못했습니다.</dd></div>
  <div><dt>개선 전</dt><dd>중단 처리까지 약 4초</dd></div>
  <div><dt>개선</dt><dd>범위 크기는 바꿀 값이나 모델이 바뀔 때만 계산하도록 했습니다.</dd></div>
  <div><dt>개선 후</dt><dd>25~39ms</dd></div>
  <div><dt>재검증</dt><dd>개발 환경 10회와 배포용 빌드 3회 반복 검사 모두 통과. "1초 안에, 계산이 끝나기 전에 중단"을 검사하는 스크립트를 추가했습니다.</dd></div>
  <div><dt>근거</dt><dd><a class="text-link" href="https://github.com/Yarong-i/yarong-balance-lab/commit/b7bba56">커밋 b7bba56</a>, <a class="text-link" href="https://github.com/Yarong-i/yarong-balance-lab/blob/v0.1.0/e2e/optimizer-cancel.mjs">e2e/optimizer-cancel.mjs</a></dd></div>
</dl>

### CASE 03. 설비 전환 직후 입력값 혼입

<dl>
  <div><dt>발견 환경</dt><dd>공개 배포 중 처음 실행한 GitHub Actions Linux CI</dd></div>
  <div><dt>재현 절차</dt><dd><ol>
    <li>설비를 선택한다.</li>
    <li>다른 설비로 전환한다.</li>
    <li>전환 직후 설비 이름을 변경한다.</li>
    <li>저장된 이름을 확인한다.</li>
  </ol></dd></div>
  <div><dt>기대 결과</dt><dd>Smelter</dd></div>
  <div><dt>실제 결과</dt><dd>FurnaceSmelter</dd></div>
  <div><dt>원인</dt><dd>설비를 바꾼 직후 입력창에 이전 대상의 값이 한 프레임 동안 남아 있었고, 그 사이에 입력하면 이전 값 뒤에 글자가 붙었습니다.</dd></div>
  <div><dt>기존 검증의 문제</dt><dd>이름에 특정 문자열이 포함되어 있는지만 검사해서, 잘못된 결과도 통과했습니다.</dd></div>
  <div><dt>개선</dt><dd>설비 전환과 입력 상태가 같은 화면 갱신에서 맞춰지도록 고치고, 이름 검사를 정확한 일치로 강화했습니다.</dd></div>
  <div><dt>재검증</dt><dd>새 회귀 테스트가 수정 전 코드에서는 실패하고 수정 후에는 통과하는 것을 확인했습니다.</dd></div>
  <div><dt>근거</dt><dd><a class="text-link" href="https://github.com/Yarong-i/yarong-balance-lab/commit/b111002">커밋 b111002</a>, <a class="text-link" href="https://github.com/Yarong-i/yarong-balance-lab/blob/v0.1.0/tests/ui-economy.test.tsx">tests/ui-economy.test.tsx</a>, <a class="text-link" href="https://github.com/Yarong-i/yarong-balance-lab/blob/v0.1.0/e2e/i18n.mjs">e2e/i18n.mjs</a></dd></div>
</dl>

## 검증 및 성과

v0.1.0 공개 시점(2026년 12월 13일) 기준입니다.

- 단위 및 UI 테스트 379개 통과 ([v0.1.0 커밋의 GitHub Actions 기록](https://github.com/Yarong-i/yarong-balance-lab/actions/runs/49058989904))
- 자동 밸런싱 알고리즘 4종: 모든 조합 계산, 차분 진화, 유전 알고리즘, 무작위 탐색
- 합성 벤치마크 문제 13개로 알고리즘 비교. 이 프로젝트의 엔진으로 만든 문제이며, 실제 게임 경제를 대표한다는 근거는 없습니다.
- 한국어·영어 지원
- GitHub Actions 자동 검증 및 배포: `main`에 올릴 때마다 타입 검사, 테스트, 빌드, 브라우저 검사를 통과한 빌드만 배포합니다.
- 대규모 모델 화면 갱신 시간 약 95% 단축: 설비 200개, 이벤트 약 13,000개인 테스트 모델에서 다시 그리기 3,294\~3,515ms → 128\~175ms. 개발 중 한 환경에서 측정한 값이며, 측정 환경에 따라 달라질 수 있습니다.

아직 확인하지 않은 것도 있습니다. 출시된 게임의 실제 플레이 데이터와 비교하지 않았고, 가상 플레이어는 정해진 규칙으로 움직이므로 실제 사람의 선택을 대표하지 않습니다. 사용자 수나 만족도 같은 지표는 집계하지 않았습니다.
