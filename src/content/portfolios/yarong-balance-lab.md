---
title: "Yarong Balance Lab"
subtitle: "목표 플레이 시간에 맞는 게임 경제 설정을 탐색하는 도구"
kind: 개인 프로젝트 · 오픈소스(MIT) · 공개 운영 중
recordedAt: 2026-12-13
technologies: [TypeScript, React, Vite, IndexedDB, Web Worker, Vitest, GitHub Actions, ChatGPT, Claude Code]
goal: "원하는 플레이 시간을 먼저 정하고, 그 시간에 맞는 설비 가격을 계산으로 찾는 도구를 만들어 공개했습니다."
role: "기획, 요구사항 정의, 기능 방향 결정, 결과 검수. 코드 구현과 자동화 테스트는 대부분 Claude Code로 작성했습니다."
current: "2026년 12월 13일 v0.1.0 공개, 운영 중. 출시된 게임의 실제 데이터와는 아직 비교하지 않았습니다."
stats:
  - value: "379개"
    label: "단위·UI 테스트 통과"
    href: "#results"
  - value: "약 95%"
    label: "대규모 모델 화면 갱신 시간 단축"
    href: "#results"
  - value: "60/60"
    label: "저장 완료 후 데이터 복원 검증"
    href: "#case-01"
jumps:
  - label: "프로젝트 개요"
    href: "#overview"
  - label: "기획 사례"
    href: "#design-cases"
  - label: "QA 검증 사례"
    href: "#qa-cases"
  - label: "검증 및 성과"
    href: "#results"
  - label: "GitHub"
    href: "https://github.com/Yarong-i/yarong-balance-lab"
---

<h2 id="overview">프로젝트 개요</h2>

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
    <li>ChatGPT: 설계, 기술 조사, 계산 검증</li>
    <li>Claude Code: 대부분의 코드 구현, 자동화 테스트 작성, 결함 수정</li>
  </ul></dd></div>
</dl>

프로젝트의 기획, 요구사항 정의, 기능 방향 결정 및 결과 검수를 담당했습니다. ChatGPT를 활용해 설계와 기술 조사, 계산 검증을 진행했으며, Claude Code를 통해 대부분의 코드 구현과 자동화 테스트 작성을 진행했습니다.

<h2 id="design-cases">기획 사례</h2>

<h3 id="design-1">사례 1. 목표 시간 기반 자동 밸런싱</h3>

<div class="pf-result">
  <div><span>분류기 가격</span><strong>480원 → 720원</strong></div>
  <div><span>첫 환생</span><strong>79.57초 → 89.57초</strong></div>
</div>

원하는 진행 시간을 맞추려면 설비 가격을 바꾸고 다시 확인하는 일을 여러 번 반복해야 했습니다. 그래서 목표 시간과 바꿀 수 있는 가격 범위를 입력하면, 조건을 만족하는 가격 조합을 찾아 주도록 기획했습니다.

폐품 공장 예제에서 목표를 첫 환생 90초(±0.5초)로 두고, 분류기 가격 240\~960원(10원 단위)의 73개 조합을 모두 계산했습니다. 목표를 만족한 후보는 720원, 730원, 740원 3개였습니다. 후보가 여러 개일 때는 기존 설정에서 가장 적게 바뀌는 값을 추천하도록 정해 720원이 추천되었습니다.

이 결과는 제가 정한 탐색 범위(분류기 가격 하나, 240\~960원, 10원 단위) 안에서 확인한 것입니다. 범위 밖의 가격이나 다른 설비의 변경은 계산하지 않았습니다.

<figure>
  <img src="/media/balance-lab/before-after.webp" alt="변경 전후 비교 화면. 원본 첫 번째 환생까지 79.57초, 추천 89.57초, 분류기 첫 구매 가격 720원(기존 대비 +240)과 단계별 도달 시간 그래프" width="1440" height="900" loading="lazy" decoding="async" />
  <figcaption>변경 전후 비교 · v0.1.0 실제 화면</figcaption>
</figure>

<h3 id="design-2">사례 2. 가격 인하가 오히려 성장을 늦춘 사례</h3>

<div class="pf-result">
  <div><span>노점 가격 10% 인하</span><strong>첫 환생 0.83초 지연</strong></div>
  <div><span>노점 가격 10% 인상</span><strong>첫 환생 4.62초 단축</strong></div>
</div>

분기형 경제 예제에서 살 수 있으면 바로 사는 즉시 구매 전략으로, 노점의 첫 구매 가격만 바꿔 다시 계산한 결과입니다.

| 노점 가격 | 첫 환생까지 | 예제와 비교 |
|---|---|---|
| 15원 (예제) | 1,969.28초 | — |
| 13.5원 (10% 인하) | 1,970.12초 | 0.83초 늦어짐 |
| 16.5원 (10% 인상) | 1,964.67초 | 4.62초 빨라짐 |

노점은 레벨마다 초당 1원, 공방은 초당 12원을 더합니다. 노점이 싸지면 살 수 있는 순간이 더 자주 오고, 이 전략은 살 수 있는 것을 바로 사기 때문에 저렴한 노점을 더 사느라 효율이 높은 공방의 구매가 늦어집니다. 10% 인하 시 24번째 구매부터 순서가 달라졌고, 첫 환생까지의 구매 횟수가 111회에서 112회로 늘었습니다.

가격을 내리면 진행이 빨라진다는 직관이 항상 맞지는 않기 때문에, 가격 영향 분석에 "구매 순서 바뀜" 표시와 순서가 갈라지는 지점을 보여 주는 기능을 두었습니다.

이 결과는 실제 게임의 이용자 데이터가 아니라, 분기형 경제 예제와 즉시 구매 전략이라는 특정 시뮬레이션 조건에서 관찰한 것입니다. 구매 방식이나 다른 수치가 바뀌면 방향이 달라질 수 있습니다.

<figure>
  <img src="/media/balance-lab/price-impact.webp" alt="가격 영향 분석 화면. 분기형 경제 예제에서 설비별로 가격을 10% 내렸을 때의 첫 환생 시간 변화 표. 노점은 15원에서 13.5원으로 내리면 0.83초 늦어지고 구매 순서 바뀜으로 표시된다" width="1440" height="900" loading="lazy" decoding="async" />
  <figcaption>가격 영향 분석 · v0.1.0 실제 화면</figcaption>
</figure>

<h2 id="qa-cases">QA 검증 사례</h2>

공개 전후에 나온 결함 3건입니다. 수치는 저장소의 [공개 전 검수 보고서(RELEASE_AUDIT.md)](https://github.com/Yarong-i/yarong-balance-lab/blob/v0.1.0/docs/RELEASE_AUDIT.md)와 커밋에 남은 값입니다.

<h3 id="case-01">CASE 01. 저장 완료 표시 이후 데이터 유실</h3>
<p class="pf-case-kind">결함 분류: 데이터 무결성</p>

<div class="pf-result">
  <div><span>수정 전</span><strong>10회 중 5회 데이터 유실</strong><small>CPU 8배 저속 환경</small></div>
  <div><span>수정 후</span><strong>60회 모두 정상 복원</strong><small>저장 완료 표시 후 새로고침. 일반 환경 30회, CPU 8배 저속 환경 30회</small></div>
</div>

<dl>
  <div><dt>증상</dt><dd>추천 설정을 적용하고 "저장됨" 표시를 확인한 뒤 새로고침했는데, 적용 전 설정으로 돌아가는 경우가 있었습니다.</dd></div>
  <div><dt>판단과 검증</dt><dd>자동 검증에서 11회 중 1회 실패한 뒤 재실행에서는 모두 통과했습니다. 저장 데이터가 유실될 가능성이 있어 공개 전 추가 검증을 진행했습니다. 저속 환경에서 재현한 결과 실제 제품 결함으로 확인됐습니다.</dd></div>
  <div><dt>기대 결과</dt><dd>"저장됨" 표시 이후 새로고침하면 최신 설정이 유지된다.</dd></div>
  <div><dt>실제 결과</dt><dd>변경 전 데이터가 복원되는 경우가 있었다.</dd></div>
  <div><dt>원인 분석</dt><dd>300ms 저장 지연 동안 화면에 이전 변경의 "저장됨" 표시가 그대로 남아 있었고, 페이지를 떠날 때 최신 데이터의 저장이 늦게 시작되었습니다.</dd></div>
  <div><dt>개선 내용</dt><dd>최신 변경 상태와 저장 완료 상태를 구분하고, 관련 데이터를 하나의 트랜잭션으로 저장하도록 통합했습니다. 대기 시간을 늘리거나 실패를 무시하는 방식은 쓰지 않았습니다.</dd></div>
  <div><dt>재검증 결과</dt><dd>수정 전 측정은 CPU 8배 저속 환경 10회, 수정 후는 일반 환경 30회와 CPU 8배 저속 환경 30회로, 모두 "저장됨" 표시 이후 새로고침해 복원 여부를 확인했습니다. 같은 검사를 수정 전 코드에 실행하면 실패해, 검사가 이 결함을 잡는다는 것도 확인했습니다.</dd></div>
  <div><dt>남은 한계</dt><dd>"저장 중"일 때 페이지를 강제로 닫으면 마지막 변경이 남지 않을 수 있습니다. 보장 대상은 "저장됨"이 표시된 이후입니다.</dd></div>
  <div><dt>관련 근거</dt><dd><a href="https://github.com/Yarong-i/yarong-balance-lab/commit/adfdbf7">커밋 adfdbf7</a>, <a href="https://github.com/Yarong-i/yarong-balance-lab/blob/v0.1.0/tests/save-pipeline.test.ts">tests/save-pipeline.test.ts</a>, <a href="https://github.com/Yarong-i/yarong-balance-lab/blob/v0.1.0/e2e/save.mjs">e2e/save.mjs</a></dd></div>
</dl>

<h3 id="case-02">CASE 02. 자동 밸런싱 중단 반응 지연</h3>
<p class="pf-case-kind">결함 분류: 성능 및 사용자 입력 반응성</p>

<div class="pf-result">
  <div><span>수정 전</span><strong>약 4초</strong><small>[중단]을 누른 뒤 처리되기까지</small></div>
  <div><span>수정 후</span><strong>25~39ms</strong><small>개발 환경 10회, 배포용 빌드 3회 반복 측정</small></div>
</div>

<dl>
  <div><dt>증상</dt><dd>큰 범위의 자동 밸런싱을 실행하는 중에 [중단]을 눌러도 제때 멈추지 않았습니다.</dd></div>
  <div><dt>판단과 검증</dt><dd>처음에는 자동 검증이 가끔 실패하는 테스트 타이밍 문제처럼 보였습니다. 측정해 보니 실행 중 화면이 5초 중 4.9초 동안 쉬지 않고 계산에 묶여 있었고, 중단 클릭이 계산이 거의 끝난 뒤에야 처리되는 실제 화면 처리 문제였습니다.</dd></div>
  <div><dt>원인 분석</dt><dd>진행률이 갱신될 때마다(초당 약 10회) 변수 표가 범위의 모든 값, 약 90만 개를 다시 만들고 정렬했습니다.</dd></div>
  <div><dt>개선 내용</dt><dd>범위 크기는 바꿀 값이나 모델이 바뀔 때만 계산하도록 했습니다. 대기 시간을 늘리거나 실패를 무시하지 않았습니다.</dd></div>
  <div><dt>재검증 결과</dt><dd>"1초 안에, 계산이 끝나기 전에 중단"을 확인하는 반복 검사를 추가해, 개발 환경 10회와 배포용 빌드 3회 모두 통과했습니다.</dd></div>
  <div><dt>관련 근거</dt><dd><a href="https://github.com/Yarong-i/yarong-balance-lab/commit/b7bba56">커밋 b7bba56</a>, <a href="https://github.com/Yarong-i/yarong-balance-lab/blob/v0.1.0/e2e/optimizer-cancel.mjs">e2e/optimizer-cancel.mjs</a></dd></div>
</dl>

<h3 id="case-03">CASE 03. 설비 전환 직후 입력값 혼입</h3>
<p class="pf-case-kind">결함 분류: 입력 데이터 정확성</p>

<div class="pf-result">
  <div><span>기대 결과</span><strong><code>Smelter</code></strong></div>
  <div><span>실제 결과</span><strong><code>FurnaceSmelter</code></strong></div>
</div>

<dl>
  <div><dt>발견 환경</dt><dd>공개 배포 중 처음 실행한 GitHub Actions Linux CI. 내보내기 검사가 실패해 값을 확인해 보니 이름이 <code>FurnaceSmelter</code>였습니다.</dd></div>
  <div><dt>재현 절차</dt><dd><ol>
    <li>설비를 선택한다.</li>
    <li>다른 설비로 전환한다.</li>
    <li>전환 직후 설비 이름을 변경한다.</li>
    <li>저장된 이름을 확인한다.</li>
  </ol></dd></div>
  <div><dt>원인 분석</dt><dd>설비를 바꾼 직후 입력창에 이전 대상의 값이 한 프레임 동안 남아 있었고, 그 사이에 입력하면 이전 값 뒤에 글자가 붙었습니다.</dd></div>
  <div><dt>기존 검사가 놓친 이유</dt><dd>이름을 확인하던 기존 자동 검사는 저장된 이름에 <code>Smelter</code>가 들어 있는지만 봤습니다. <code>FurnaceSmelter</code>에도 <code>Smelter</code>가 들어 있으므로 잘못된 결과도 통과했습니다.</dd></div>
  <div><dt>개선 내용</dt><dd>설비 전환과 입력 상태가 같은 화면 갱신에서 맞춰지도록 고쳤습니다. 검증 기준도 "포함"에서 "정확한 일치"로 강화했습니다.</dd></div>
  <div><dt>재검증 결과</dt><dd>새 회귀 테스트가 수정 전 코드에서는 실패하고 수정 후에는 통과하는 것을 확인했습니다.</dd></div>
  <div><dt>관련 근거</dt><dd><a href="https://github.com/Yarong-i/yarong-balance-lab/commit/b111002">커밋 b111002</a>, <a href="https://github.com/Yarong-i/yarong-balance-lab/blob/v0.1.0/tests/ui-economy.test.tsx">tests/ui-economy.test.tsx</a>, <a href="https://github.com/Yarong-i/yarong-balance-lab/blob/v0.1.0/e2e/i18n.mjs">e2e/i18n.mjs</a></dd></div>
</dl>

<h2 id="results">검증 및 성과</h2>

v0.1.0 공개 시점(2026년 12월 13일) 기준입니다.

- 단위 및 UI 테스트 379개 통과 ([v0.1.0 커밋의 GitHub Actions 기록](https://github.com/Yarong-i/yarong-balance-lab/actions/runs/49058989904))
- 자동 밸런싱 알고리즘 4종: 모든 조합 계산, 차분 진화, 유전 알고리즘, 무작위 탐색
- 합성 벤치마크 문제 15개(조정용 2개, 평가용 13개)로 알고리즘 비교. 이 프로젝트의 엔진으로 만든 문제이며, 실제 게임 경제를 대표한다는 근거는 없습니다.
- 한국어·영어 지원
- GitHub Actions 자동 검증 및 배포: `main`에 올릴 때마다 타입 검사, 테스트, 빌드, 브라우저 검사를 통과한 빌드만 배포합니다.
- 대규모 모델 화면 갱신 시간 약 95% 단축: 설비 200개, 이벤트 약 13,000개인 테스트 모델에서 화면 갱신 3,294\~3,515ms → 128\~175ms. 개발 단계(P3.3)에서 측정한 값이며, 측정 환경에 따라 달라질 수 있습니다.

아직 확인하지 않은 것도 있습니다. 출시된 게임의 실제 플레이 데이터와 비교하지 않았고, 가상 플레이어는 정해진 규칙으로 움직이므로 실제 사람의 선택을 대표하지 않습니다. 사용자 수나 만족도 같은 지표는 집계하지 않았습니다.
