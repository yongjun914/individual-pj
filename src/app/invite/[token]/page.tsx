import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { SubmitButton } from "@/components/submit-button";
import { ROLE_LABELS, ROLE_OPTIONS, type MemberRole } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { termLabel } from "@/lib/terms";

import { acceptInvitation } from "./actions";

export const metadata: Metadata = { title: "학생회 초대" };

type Preview = {
  organization_name: string;
  school_name: string;
  term_name: string;
  role: string;
  already_member: boolean;
};

export default function InvitePage(props: PageProps<"/invite/[token]">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <Suspense fallback={<p className="text-center text-zinc-500">초대 정보를 확인하는 중…</p>}>
        <InviteContent {...props} />
      </Suspense>
    </main>
  );
}

async function InviteContent({ params, searchParams }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const { error } = await searchParams;

  const supabase = await createClient();
  const { data } = await supabase.rpc("get_invitation_preview", { p_token: token });
  const invite = (data as Preview[] | null)?.[0];

  if (!invite) {
    return (
      <div className="space-y-4 text-center">
        <h1 className="text-xl font-semibold">초대 링크를 쓸 수 없어요</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          링크가 만료되었거나 폐기되었어요. 학회장·부학회장에게 새 링크를 요청해 주세요.
        </p>
        <Link href="/" className="inline-block text-sm text-blue-600 underline-offset-4 hover:underline">
          홈으로
        </Link>
      </div>
    );
  }

  // 예전 역할별 링크는 그 역할을 미리 골라 둔다 (새 링크는 '부원')
  const defaultRole: MemberRole = ROLE_OPTIONS.includes(invite.role as MemberRole) ? (invite.role as MemberRole) : "member";

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <p className="text-sm text-zinc-500">{invite.school_name}</p>
        <h1 className="text-2xl font-semibold">{invite.organization_name}</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          {termLabel(invite.term_name)} 학생회 멤버로 초대받았어요.
          {!invite.already_member && " 내 직책을 골라 참여해 주세요."}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error === "role" ? "직책을 골라 주세요." : "참여하지 못했습니다. 잠시 후 다시 시도해 주세요."}
        </p>
      )}

      {invite.already_member ? (
        <Link
          href="/"
          className="flex h-12 items-center justify-center rounded-full btn-glow bg-blue-600 font-medium text-white hover:bg-blue-700"
        >
          이미 참여 중이에요 · 홈으로
        </Link>
      ) : (
        <form action={acceptInvitation} className="space-y-5">
          <input type="hidden" name="token" value={token} />
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">내 직책</legend>
            <div className="grid gap-2">
              {ROLE_OPTIONS.map((r) => (
                <label
                  key={r}
                  className="flex h-12 cursor-pointer items-center gap-3 rounded-xl border border-zinc-300 px-4 has-[:checked]:border-blue-600 has-[:checked]:bg-blue-50 has-[:checked]:font-medium has-[:checked]:text-blue-700 dark:border-zinc-700 dark:has-[:checked]:bg-blue-950 dark:has-[:checked]:text-blue-300"
                >
                  <input type="radio" name="role" value={r} defaultChecked={r === defaultRole} required className="h-4 w-4 accent-blue-600" />
                  {ROLE_LABELS[r]}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block space-y-2">
            <span className="text-sm font-medium">
              부서·직책 이름 <span className="font-normal text-zinc-500">(선택)</span>
            </span>
            <input
              name="position"
              maxLength={50}
              placeholder="예: 기획부장, 총무부 차장"
              className="h-12 w-full rounded-xl border border-zinc-300 bg-white px-4 text-base outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 dark:border-zinc-700 dark:bg-zinc-900"
            />
          </label>
          <SubmitButton pendingText="참여하는 중…" className="btn-glow bg-blue-600 text-white hover:bg-blue-700">
            참여하기
          </SubmitButton>
        </form>
      )}
    </div>
  );
}
