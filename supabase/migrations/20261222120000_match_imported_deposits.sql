-- 거래내역 파일로 가져온 입금도 행사 참가비와 자동으로 대조한다.
--
-- 지금까지는 입금 문자로 만들어진 수입(payment_event_id가 있는 것)만 대조했다.
-- 통장이 문자 알림을 지원하지 않으면(토스뱅크 등) 거래내역 파일로 입금을 가져오는데,
-- 이때도 입금자명·금액이 맞는 참가자가 딱 한 명이면 납부로 체크한다.
--
-- 대조 대상: 계좌 입금(transfer)이고 수입 항목이 '기타' 또는 '행사 별도 납입'인 수입.
--   (학회비·이월액처럼 다른 항목으로 정해 둔 수입은 건드리지 않는다)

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
    and public.compact_name(p.name) = v_name
    and (v_no is null or p.student_no = v_no)
    and public.participant_due(e.kind::text, e.fee, p.fields) = new.amount;

  if cardinality(v_ids) = 1 then
    perform public.link_deposit(new.id, v_ids[1]);
  end if;
  return null;
end;
$$;

-- 행사 화면 '입금 확인 필요': 문자로 들어왔든 파일로 가져왔든, 참가비 배수인데 아직 연결되지 않은 계좌 입금
create or replace function public.event_unmatched_deposits(p_event_id uuid)
returns table (income_id uuid, payer text, amount bigint, received_on date)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_event public.events;
begin
  select * into v_event from public.events where id = p_event_id and deleted_at is null;
  if v_event.id is null or not public.has_term_permission(v_event.term_id, 'events') then
    return;
  end if;

  return query
  select i.id, i.payer, i.amount, i.received_on
  from public.incomes i
  where i.term_id = v_event.term_id
    and i.deleted_at is null
    and i.payment_method = 'transfer'
    and i.source in ('기타', '행사 별도 납입')
    and v_event.fee > 0
    and i.amount % v_event.fee = 0
    and i.amount <= v_event.fee * 20
    and not exists (select 1 from public.event_participants p where p.paid_income_id = i.id)
  order by i.received_on desc, i.created_at desc
  limit 50;
end;
$$;

revoke execute on function public.match_deposit_income() from public, anon, authenticated;
