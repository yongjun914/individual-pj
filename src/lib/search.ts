/** 목록 화면 검색어 (주소의 ?q=) */

/** 검색어 최대 길이 */
export const MAX_SEARCH = 40;

/**
 * 검색어를 정리한다. 비어 있으면 null.
 * PostgREST 필터 문법에 쓰이는 문자(쉼표·괄호·따옴표·와일드카드)는 빼서 검색 조건이 깨지지 않게 한다.
 */
export function cleanSearch(raw: unknown): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") return null;
  const q = value
    .replace(/[,()%*_\\"'.:]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_SEARCH);
  return q || null;
}

/** 여러 칸 중 하나라도 검색어를 포함하면 맞는 조건 (supabase .or()에 넣는다) */
export function ilikeAny(columns: string[], q: string) {
  return columns.map((c) => `${c}.ilike.%${q}%`).join(",");
}
