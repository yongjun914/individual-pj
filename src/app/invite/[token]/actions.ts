"use server";

import { redirect } from "next/navigation";

import { ROLE_OPTIONS, type MemberRole } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";

/** 초대 수락: 고른 직책(역할)으로 해당 연도의 멤버가 되고 홈으로 이동 */
export async function acceptInvitation(formData: FormData) {
  const token = formData.get("token");
  if (typeof token !== "string" || !token) redirect("/");

  const role = formData.get("role");
  const position = String(formData.get("position") ?? "").trim().slice(0, 50);
  if (!ROLE_OPTIONS.includes(role as MemberRole)) {
    redirect(`/invite/${encodeURIComponent(token)}?error=role`);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_invitation", { p_token: token, p_role: role, p_position: position });

  if (error) {
    console.error("accept_invitation 실패", error);
    redirect(`/invite/${encodeURIComponent(token)}?error=1`);
  }

  redirect("/");
}
