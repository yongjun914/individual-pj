/**
 * 학생회 '연도' 표시.
 * DB의 terms(연도)는 이름을 자유롭게 쓸 수 있지만, 보통 "2026"처럼 연도 숫자만 넣는다.
 * 숫자 네 자리면 "2026년"으로 보여 준다.
 */
export function termLabel(name: string) {
  const trimmed = name.trim();
  return /^\d{4}$/.test(trimmed) ? `${trimmed}년` : trimmed;
}

/**
 * 연도 이름에서 연도 숫자를 꺼낸다 ("2027" → 2027, "2027년 제39대" → 2027).
 * 이름에 4자리 연도가 없으면 fallback(보통 올해)을 쓴다.
 */
export function termYear(name: string, fallback: number) {
  const match = name.match(/(?:19|20)\d{2}/);
  return match ? Number(match[0]) : fallback;
}

/** "2026년 전자공학과 학생회" */
export function termOrgLabel(termName: string, orgName: string) {
  return `${termLabel(termName)} ${orgName}`;
}
