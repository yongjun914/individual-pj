// 행사 관리 계산과 명단 붙여 넣기 테스트. 실행: npm run test:unit
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { eventStatus, jacketSummary, normalizeGrade, normalizeStudentNo, paidTotal } from "../../src/lib/events.ts";
import { isYes, parseRoster } from "../../src/lib/roster-import.ts";

describe("학번 정리 (앞 2자리)", () => {
  test("여러 형식", () => {
    assert.equal(normalizeStudentNo("24"), "24");
    assert.equal(normalizeStudentNo("24학번"), "24");
    assert.equal(normalizeStudentNo("2024"), "24");
    assert.equal(normalizeStudentNo("2024123456"), "24");
    assert.equal(normalizeStudentNo(23), "23");
    assert.equal(normalizeStudentNo(" 22 "), "22");
  });
  test("알아볼 수 없으면 null", () => {
    assert.equal(normalizeStudentNo(""), null);
    assert.equal(normalizeStudentNo("2"), null);
    assert.equal(normalizeStudentNo("abc"), null);
    assert.equal(normalizeStudentNo("24a"), null);
    assert.equal(normalizeStudentNo("123"), null);
  });
  test("학년", () => {
    assert.equal(normalizeGrade("3"), 3);
    assert.equal(normalizeGrade("3학년"), 3);
    assert.equal(normalizeGrade(""), null);
    assert.equal(normalizeGrade("9"), null);
  });
});

describe("행사 진행 상태", () => {
  test("예정·진행 중·끝남·미정", () => {
    assert.equal(eventStatus(null, null, "2026-03-01"), "undated");
    assert.equal(eventStatus("2026-03-05", null, "2026-03-01"), "upcoming");
    assert.equal(eventStatus("2026-03-05", null, "2026-03-05"), "ongoing");
    assert.equal(eventStatus("2026-03-05", "2026-03-06", "2026-03-06"), "ongoing");
    assert.equal(eventStatus("2026-03-05", "2026-03-06", "2026-03-07"), "done");
  });
});

describe("과잠 집계와 참가비", () => {
  const rows = [
    { fields: { 사이즈: "m", 수량: "1" }, paid: true },
    { fields: { 사이즈: "L", 수량: "2벌" }, paid: true },
    { fields: { 사이즈: "M" }, paid: false },
    { fields: { 사이즈: "" }, paid: false },
  ];
  test("사이즈별 수량, 사이즈 순서, 미정", () => {
    assert.deepEqual(jacketSummary(rows), {
      sizes: [
        { size: "M", count: 2 },
        { size: "L", count: 2 },
        { size: "미정", count: 1 },
      ],
      total: 5,
    });
  });
  test("과잠은 납부한 수량 × 가격", () => {
    assert.deepEqual(
      { count: paidTotal("jacket", 40000, rows).count, amount: paidTotal("jacket", 40000, rows).amount },
      { count: 2, amount: 120000 },
    );
  });
  test("그 외는 납부 인원 × 참가비", () => {
    assert.deepEqual(
      { count: paidTotal("opening", 15000, rows).count, amount: paidTotal("opening", 15000, rows).amount },
      { count: 2, amount: 30000 },
    );
  });
});

describe("명단 붙여 넣기", () => {
  test("구글폼 응답 시트 (머리글 + 탭, 타임스탬프 무시)", () => {
    const text = [
      "타임스탬프\t이름을 적어 주세요\t학번 (예: 24)\t학년\t사이즈",
      "2026. 3. 1 오후 3:00:00\t홍길동\t2024123456\t1학년\tM",
      "2026. 3. 1 오후 3:01:00\t김학생\t23학번\t\tL",
    ].join("\n");
    const { rows, errors } = parseRoster(text, ["사이즈", "이니셜", "수량"]);
    assert.equal(errors.length, 0);
    assert.deepEqual(rows.map((r) => [r.name, r.student_no, r.grade, r.fields]), [
      ["홍길동", "24", 1, { 사이즈: "M" }],
      ["김학생", "23", null, { 사이즈: "L" }],
    ]);
  });

  test("머리글 없이 '이름, 학번, 학년' 순서", () => {
    const { rows, errors } = parseRoster("홍길동\t24\t1\n이학생\t22", []);
    assert.equal(errors.length, 0);
    assert.deepEqual(rows.map((r) => [r.name, r.student_no, r.grade]), [
      ["홍길동", "24", 1],
      ["이학생", "22", null],
    ]);
  });

  test("쉼표로 나뉜 글도 읽음 (CSV)", () => {
    const { rows } = parseRoster("이름,학번\n박학생,25", []);
    assert.deepEqual(rows.map((r) => [r.name, r.student_no]), [["박학생", "25"]]);
  });

  test("잘못된 줄은 이유와 함께 따로 모은다", () => {
    const { rows, errors } = parseRoster("이름\t학번\n\t24\n최학생\t2\n정학생\t21", []);
    assert.deepEqual(rows.map((r) => r.name), ["정학생"]);
    assert.deepEqual(errors.map((e) => [e.line, e.reason.slice(0, 6)]), [
      [2, "이름이 없어"],
      [3, "학번을 알아"],
    ]);
  });

  test("비상 연락처는 '연락처'·'전화번호' 머리글도 알아봄", () => {
    const { rows } = parseRoster("성명\t학번\t전화번호\n홍길동\t24\t010-0000-0000", ["참가 일정", "비상 연락처"]);
    assert.deepEqual(rows[0].fields, { "비상 연락처": "010-0000-0000" });
  });
});

describe("붙여 넣기의 납부·참석 칸", () => {
  test("머리글에 납부·참석 칸이 있으면 값대로 체크", () => {
    const { rows } = parseRoster("이름\t학번\t입금 여부\t참석\n홍길동\t24\tO\t참석\n이학생\t22\tX\t", []);
    assert.equal(rows[0].paid, true);
    assert.equal(rows[0].attended, true);
    assert.equal(rows[1].paid, false);
    assert.equal(rows[1].attended, false);
  });
  test("칸이 없으면 값을 정하지 않는다", () => {
    const { rows } = parseRoster("이름\t학번\n홍길동\t24", []);
    assert.equal(rows[0].paid, undefined);
    assert.equal(rows[0].attended, undefined);
  });
  test("체크로 보는 표시", () => {
    for (const v of ["O", "o", "○", "예", "네", "Y", "✓", "입금 완료", "납부함", "참석"]) assert.equal(isYes(v), true, v);
    for (const v of ["", "X", "아니요", "미납", "불참", "-"]) assert.equal(isYes(v), false, v);
  });
});

describe("학회비 납부 조사 구글폼 붙여 넣기", () => {
  const sheet = [
    "타임스탬프\t이름을 적어 주세요\t학번\t학회비를 납부하셨나요?",
    "2027. 3. 2 오후 1:00:00\t홍길동\t24\t네, 납부했어요",
    "2027. 3. 2 오후 1:01:00\t김학생\t23\t아니요",
    "2027. 3. 2 오후 1:02:00\t이희석\t23\t냈습니다",
    "2027. 3. 2 오후 1:03:00\t박미납\t25\t아직 안 냈어요",
  ].join("\n");
  const { rows } = parseRoster(sheet, []);

  test("긴 질문 제목도 납부 칸으로 찾는다", () => {
    assert.equal(rows.length, 4);
    assert.ok(rows.every((r) => r.paid !== undefined));
  });

  test("냈다고 답한 사람만 납부", () => {
    assert.deepEqual(
      rows.filter((r) => r.paid).map((r) => r.name),
      ["홍길동", "이희석"],
    );
  });

  test("부정 답변은 미납", () => {
    for (const v of ["안 냈어요", "아직 안 했어요", "납부 안 함", "못 냈어요", "아니요, 안 냈습니다"]) assert.equal(isYes(v), false, v);
    for (const v of ["냈어요", "납부했습니다", "네 입금했어요"]) assert.equal(isYes(v), true, v);
  });
});
