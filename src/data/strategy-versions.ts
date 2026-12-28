// Names of the strategy versions. Dates are never written here: a version starts on the first day whose recorded run
// used it (research days and live/index.json carry the version). A listed version without a record is 운용 예정;
// a recorded id that is not listed here is shown under its id, so a new version needs one line for its name only.
export const STRATEGY_VERSIONS: { id: string; name: string }[] = [
  { id: 'V1', name: '기존 선별기 + 뉴스 자료' },
  { id: 'V2', name: '신규 3유형 선별기 · 공시와 시세만, 뉴스 없음' },
];
const order = (id: string) => Number(id.slice(1));
/** Listed versions and any recorded one, in version order. */
export const versionIds = (recorded: string[]) => [...new Set([...STRATEGY_VERSIONS.map((v) => v.id), ...recorded])].sort((a, b) => order(a) - order(b));
export const versionName = (id: string) => STRATEGY_VERSIONS.find((v) => v.id === id)?.name ?? '';
