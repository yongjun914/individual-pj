-- 학생회 멤버(집행부) 참가비 면제.
--
-- 행사 명단에 '학생회 멤버 일괄 추가'로 넣을 때 참가비 면제로 표시할 수 있다.
-- 학회비 면제(dues_exempt)와 같이 '납부'로 체크되지만, 돈을 낸 것이 아니므로
--   - 입금 문자·거래내역의 자동 대조 대상에서 빠지고
--   - 참가비 수입(별도 납입) 합계에도 들어가지 않는다.
-- 학회비 면제와 구분해서 보여 주려고 따로 칸을 둔다.

alter table public.event_participants
  add column staff_exempt boolean not null default false;

-- 입금 대조: 면제자(학회비·학생회)는 제외
create or replace function public.match_deposit_income()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_name   text := regexp_replace(coalesce(new.payer, ''), '[^가-힣A-Za-z]', '', 'g');
  v_digits text := substring(coalesce(new.payer, '') from '[0-9]{2,4}');
  v_no     text := case when v_digits is null then null else right(v_digits, 2) end;
  v_ids    uuid[];
begin
  if new.payment_method <> 'transfer'
     or new.source not in ('기타', '행사 별도 납입')
     or v_name = '' then
    return null;
  end if;

  select array_agg(p.id) into v_ids
  from public.event_participants p
  join public.events e on e.id = p.event_id
  where e.term_id = new.term_id
    and e.deleted_at is null
    and e.fee > 0
    and not p.paid
    and not p.dues_exempt
    and not p.staff_exempt
    and public.compact_name(p.name) = v_name
    and (v_no is null or p.student_no = v_no)
    and public.participant_due(e.kind::text, e.fee, p.fields) = new.amount;

  if cardinality(v_ids) = 1 then
    perform public.link_deposit(new.id, v_ids[1]);
  end if;
  return null;
end;
$$;

revoke execute on function public.match_deposit_income() from public, anon, authenticated;

-- 입금을 직접 연결: 거래내역 파일로 가져온 입금도 연결할 수 있게 (지금까지는 문자로 들어온 입금만 받았다)
create or replace function public.assign_deposit(p_income_id uuid, p_participant_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_term_id uuid;
begin
  select e.term_id into v_term_id
  from public.event_participants p
  join public.events e on e.id = p.event_id
  where p.id = p_participant_id and e.deleted_at is null;

  if v_term_id is null or not public.has_term_permission(v_term_id, 'events') then
    raise exception '행사 관리 권한이 없어요.';
  end if;
  if not exists (
    select 1 from public.incomes i
    where i.id = p_income_id and i.term_id = v_term_id and i.deleted_at is null and i.payment_method = 'transfer'
  ) then
    raise exception '이 학생회의 계좌 입금 기록이 아니에요.';
  end if;
  if exists (select 1 from public.event_participants where paid_income_id = p_income_id) then
    raise exception '이미 다른 사람에게 연결된 입금이에요.';
  end if;

  perform public.link_deposit(p_income_id, p_participant_id);
end;
$$;

revoke execute on function public.assign_deposit(uuid, uuid) from public, anon;
grant execute on function public.assign_deposit(uuid, uuid) to authenticated;
