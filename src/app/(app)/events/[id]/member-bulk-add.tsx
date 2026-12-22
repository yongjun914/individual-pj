"use client";

import { useState, useTransition } from "react";

import { importParticipants } from "../actions";

export type MemberCandidate = {
  userId: string;
  name: string;
  /** 직책 (예: 학회장, 총무) */
  position: string;
  /** 이전 행사 명단에서 찾은 학번·학년 (없으면 빈 칸) */
  studentNo: string;
  grade: string;
  /** 이미 이 행사 명단에 같은 이름이 있다 */
  alreadyIn: boolean;
};

type Row = MemberCandidate & { checked: boolean };

const cellInput =
  "h-9 w-full rounded-lg border border-zinc-300 bg-white px-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900";

/** 학생회 멤버를 한 번에 행사 명단에 넣는다 (MT·개강총회 등 대부분 참석하는 행사용) */
export function MemberBulkAdd({ eventId, members }: { eventId: string; members: MemberCandidate[] }) {
  const [isPending, startTransition] = useTransition();
  const [rows, setRows] = useState<Row[]>(() => members.map((m) => ({ ...m, checked: !m.alreadyIn })));
  const [allAttended, setAllAttended] = useState(false);
  const [allPaid, setAllPaid] = useState(false);
  // 학생회 멤버는 기본으로 참가비 면제
  const [staffExempt, setStaffExempt] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ added: number; exempt: number } | null>(null);

  const selected = rows.filter((r) => r.checked);
  const missingNo = selected.filter((r) => !/^\d{2}$/.test(r.studentNo.trim()));
  const allChecked = rows.length > 0 && rows.every((r) => r.checked || r.alreadyIn);

  const update = (userId: string, patch: Partial<Row>) => {
    setRows((prev) => prev.map((r) => (r.userId === userId ? { ...r, ...patch } : r)));
    setDone(null);
  };

  if (members.length === 0) {
    return <p className="text-sm text-zinc-500">이 연도에 학생회 멤버가 없어요.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm">
        <label className="flex items-center gap-2 font-medium">
          <input
            type="checkbox"
            checked={allChecked}
            onChange={(e) => setRows((prev) => prev.map((r) => ({ ...r, checked: r.alreadyIn ? false : e.target.checked })))}
            className="h-5 w-5 accent-blue-600"
          />
          전체 선택
        </label>
        <span className="text-zinc-500">{selected.length}명 선택</span>
      </div>

      <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
        {rows.map((r) => (
          <li key={r.userId} className="grid grid-cols-[auto_minmax(0,1fr)_4.5rem_4rem] items-center gap-2 px-3 py-2">
            <input
              type="checkbox"
              checked={r.checked}
              disabled={r.alreadyIn}
              onChange={(e) => update(r.userId, { checked: e.target.checked })}
              aria-label={`${r.name} 선택`}
              className="h-5 w-5 accent-blue-600 disabled:opacity-40"
            />
            <div className="min-w-0">
              <p className="truncate font-medium">{r.name}</p>
              <p className="truncate text-xs text-zinc-500">{r.alreadyIn ? "이미 명단에 있음" : r.position}</p>
            </div>
            <input
              value={r.studentNo}
              onChange={(e) => update(r.userId, { studentNo: e.target.value.replace(/\D/g, "").slice(0, 2) })}
              disabled={!r.checked}
              inputMode="numeric"
              placeholder="학번"
              aria-label={`${r.name} 학번`}
              className={`${cellInput} ${r.checked && !/^\d{2}$/.test(r.studentNo) ? "border-amber-400" : ""}`}
            />
            <input
              value={r.grade}
              onChange={(e) => update(r.userId, { grade: e.target.value.replace(/\D/g, "").slice(0, 1) })}
              disabled={!r.checked}
              inputMode="numeric"
              placeholder="학년"
              aria-label={`${r.name} 학년`}
              className={cellInput}
            />
          </li>
        ))}
      </ul>

      <p className="text-xs text-zinc-500">학번은 22, 24처럼 2자리예요. 이전 행사에 넣은 적이 있으면 자동으로 채워져요.</p>

      <fieldset className="space-y-1 text-sm">
        <legend className="sr-only">추가할 때 체크</legend>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={staffExempt} onChange={(e) => setStaffExempt(e.target.checked)} className="h-5 w-5 accent-blue-600" />
          <span>
            학생회 멤버는 <strong>참가비 면제</strong>
            <span className="block text-xs text-zinc-500">납부로 체크되고 &lsquo;학생회 면제&rsquo;로 표시돼요. 참가비 수입 합계에는 들어가지 않아요.</span>
          </span>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={allAttended} onChange={(e) => setAllAttended(e.target.checked)} className="h-5 w-5 accent-blue-600" />
          모두 <strong>참석</strong>으로 체크
        </label>
        {!staffExempt && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={allPaid} onChange={(e) => setAllPaid(e.target.checked)} className="h-5 w-5 accent-blue-600" />
            모두 <strong>납부</strong>로 체크
          </label>
        )}
      </fieldset>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}
      {done && (
        <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">
          {done.added}명을 명단에 넣었어요.
          {staffExempt
            ? " 모두 학생회 면제(납부)로 체크했어요."
            : done.exempt > 0 && ` 그중 ${done.exempt}명은 학회비 납부자라 납부로 체크했어요.`}
        </p>
      )}

      <button
        type="button"
        disabled={isPending || selected.length === 0}
        onClick={() => {
          setError(null);
          if (missingNo.length > 0) {
            setError(`학번을 넣어 주세요: ${missingNo.map((r) => r.name).join(", ")}`);
            return;
          }
          startTransition(async () => {
            const result = await importParticipants(
              eventId,
              selected.map((r) => ({
                name: r.name,
                student_no: r.studentNo.trim(),
                grade: r.grade ? Number(r.grade) : null,
                fields: {},
              })),
              { allAttended, allPaid: !staffExempt && allPaid, staffExempt },
            );
            if (!result.ok) {
              setError(result.error);
              return;
            }
            setDone({ added: result.added, exempt: result.exempt });
            setRows((prev) => prev.map((r) => (r.checked ? { ...r, checked: false, alreadyIn: true } : r)));
          });
        }}
        className="h-11 w-full rounded-full btn-glow bg-blue-600 px-5 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {isPending ? "추가하는 중…" : `학생회 멤버 ${selected.length}명 명단에 추가`}
      </button>
    </div>
  );
}
