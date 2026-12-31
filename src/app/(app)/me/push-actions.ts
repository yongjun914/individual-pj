"use server";

import { requireUserId } from "@/lib/auth";
import { pushConfigured, sendPush, type PushTarget } from "@/lib/push";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };

/** 이 기기의 알림 구독을 저장한다 */
export async function savePushSubscription(sub: { endpoint: string; p256dh: string; auth: string }): Promise<Result> {
  await requireUserId("/me");
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: sub.endpoint,
    p_p256dh: sub.p256dh,
    p_auth: sub.auth,
  });
  if (error) {
    console.error("알림 구독 저장 실패", error);
    return { ok: false, error: "알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  return { ok: true };
}

/** 이 기기의 알림 구독을 지운다 */
export async function removePushSubscription(endpoint: string): Promise<Result> {
  await requireUserId("/me");
  const supabase = await createClient();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  if (error) {
    console.error("알림 구독 삭제 실패", error);
    return { ok: false, error: "알림을 끄지 못했어요." };
  }
  return { ok: true };
}

/** 내 기기들로 테스트 알림을 보낸다 */
export async function sendTestPush(): Promise<Result> {
  const userId = await requireUserId("/me");
  if (!pushConfigured()) return { ok: false, error: "서버에 알림 키가 설정되지 않았어요. 관리자에게 알려 주세요." };
  const supabase = await createClient();
  const { data } = await supabase.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", userId);
  const targets = (data ?? []) as PushTarget[];
  if (targets.length === 0) return { ok: false, error: "알림을 켠 기기가 없어요." };

  const expired = await sendPush(targets, {
    title: "알림 테스트",
    body: "알림이 잘 와요. 결제·입금 문자가 들어오면 이렇게 알려 드릴게요.",
    url: "/me",
    tag: "test",
  });
  if (expired.length > 0) await supabase.from("push_subscriptions").delete().in("endpoint", expired);
  return expired.length === targets.length ? { ok: false, error: "알림을 보내지 못했어요. 알림을 껐다가 다시 켜 주세요." } : { ok: true };
}
