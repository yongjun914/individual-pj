-- 웹 푸시 알림.
--
-- 결제·입금 문자가 들어오면 그 학생회의 '결제 문자 연동' 권한이 있는 멤버에게 알림을 보낸다.
-- 문자 웹훅은 로그인 없이(익명 키로) 동작하므로, 받을 사람 목록은 웹훅 토큰으로 인증한 경우에만 돌려준다.

-- 내 기기 구독 저장: 같은 기기(endpoint)를 다른 계정이 쓰던 경우에도 내 것으로 옮긴다
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception '로그인이 필요합니다.';
  end if;
  if p_endpoint is null or p_endpoint !~ '^https://' or length(p_endpoint) > 1000
     or coalesce(p_p256dh, '') = '' or length(p_p256dh) > 200
     or coalesce(p_auth, '') = '' or length(p_auth) > 100 then
    raise exception '알림 구독 정보가 올바르지 않아요.';
  end if;

  delete from public.push_subscriptions where endpoint = p_endpoint;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (v_user_id, p_endpoint, p_p256dh, p_auth);
end;
$$;

-- 결제 문자 토큰의 학생회에서 결제 연동 권한이 있는 멤버들의 구독 (현재 연도만)
create or replace function public.payment_push_targets(p_token text)
returns table (endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = ''
as $$
declare
  v_org_id uuid;
begin
  if p_token is null or length(p_token) < 32 then
    return;
  end if;
  select w.organization_id into v_org_id
  from public.webhook_tokens w
  where w.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    and w.revoked_at is null;
  if v_org_id is null then
    return;
  end if;

  return query
  select distinct s.endpoint, s.p256dh, s.auth
  from public.push_subscriptions s
  join public.memberships m on m.user_id = s.user_id
  join public.terms t on t.id = m.term_id
  where t.organization_id = v_org_id
    and t.is_active
    and (
      m.role in ('president', 'vice_president', 'treasurer')
      or not ('payments' = any (m.revoked_permissions))
    );
end;
$$;

-- 보내지 못한(만료된) 구독 정리: 같은 토큰으로 받은 목록에 있던 것만 지울 수 있다
create or replace function public.drop_push_subscription(p_token text, p_endpoint text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.payment_push_targets(p_token) t where t.endpoint = p_endpoint) then
    delete from public.push_subscriptions where endpoint = p_endpoint;
  end if;
end;
$$;

revoke execute on function public.save_push_subscription(text, text, text) from public, anon;
grant  execute on function public.save_push_subscription(text, text, text) to authenticated;
revoke execute on function public.payment_push_targets(text) from public;
grant  execute on function public.payment_push_targets(text) to anon, authenticated;
revoke execute on function public.drop_push_subscription(text, text) from public;
grant  execute on function public.drop_push_subscription(text, text) to anon, authenticated;
