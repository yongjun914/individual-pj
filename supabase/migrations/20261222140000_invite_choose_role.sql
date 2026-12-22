-- 초대받은 사람이 직책(역할)을 직접 고른다.
--
-- 지금까지는 초대 링크를 만들 때 역할을 정했다(학회장으로 초대, 임원으로 초대 …).
-- 이제 링크는 '학생회 멤버로 초대' 하나만 만들고, 링크를 연 사람이 역할과 부서/직책 이름을 골라 참여한다.
-- (학생회 결정: 승인 단계 없이 고른 역할로 바로 들어간다. 잘못 고르면 학회장·부학회장이 학생회원 관리에서 고친다.)
--
-- 예전 accept_invitation(p_token)은 그대로 둔다 (링크에 정해 둔 역할로 들어감).

create or replace function public.accept_invitation(
  p_token    text,
  p_role     public.member_role,
  p_position text default ''
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id  uuid := (select auth.uid());
  v_inv      public.invitations%rowtype;
  v_position text := left(trim(coalesce(p_position, '')), 50);
begin
  if v_user_id is null then
    raise exception '로그인이 필요합니다.';
  end if;
  if p_role is null then
    raise exception '직책을 골라 주세요.';
  end if;

  select * into v_inv
  from public.invitations
  where token = p_token
    and revoked_at is null
    and expires_at > now();

  if not found then
    raise exception '초대 링크가 만료되었거나 올바르지 않습니다.';
  end if;

  if not exists (select 1 from public.terms where id = v_inv.term_id and is_active) then
    raise exception '이미 끝난 기수의 초대 링크입니다.';
  end if;

  insert into public.memberships (term_id, user_id, role, position)
  values (v_inv.term_id, v_user_id, p_role, v_position)
  on conflict (term_id, user_id) do nothing;

  return public.term_org_id(v_inv.term_id);
end;
$$;

revoke execute on function public.accept_invitation(text, public.member_role, text) from public, anon;
grant  execute on function public.accept_invitation(text, public.member_role, text) to authenticated;
