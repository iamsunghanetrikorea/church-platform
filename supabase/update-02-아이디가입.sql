-- 늘사랑 배움 센터: 아이디로 가입, 이메일과 휴대폰 번호는 선택 (이미 schema.sql 을 실행한 프로젝트에 한 번만 추가 실행)
-- 연락처는 본인과 담당자·관리자만 볼 수 있습니다(profiles 표의 기존 읽기 정책).
alter table public.profiles add column if not exists login_id text;
alter table public.profiles add column if not exists contact_email text not null default '';
alter table public.profiles add column if not exists phone text not null default '';

-- 가입할 때 적은 아이디, 이름, 연락처를 회원 정보로 옮깁니다. 연락처는 비어 있어도 됩니다.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into profiles (id, name, login_id, contact_email, phone)
  values (
    new.id,
    left(coalesce(nullif(trim(m ->> 'name'), ''), '새 회원'), 40),
    nullif(left(lower(trim(coalesce(m ->> 'login_id', ''))), 40), ''),
    left(trim(coalesce(m ->> 'contact_email', '')), 120),
    left(regexp_replace(coalesce(m ->> 'phone', ''), '[^0-9+-]', '', 'g'), 20)
  );
  return new;
end $$;

-- 본인 연락처만 고치거나 지우는 전용 함수. 구분과 상태는 바꿀 수 없습니다.
create or replace function public.set_my_contact(p_email text, p_phone text) returns void language plpgsql security definer set search_path = public as $$
declare
  e text := trim(coalesce(p_email, ''));
  p text := regexp_replace(coalesce(p_phone, ''), '[^0-9+-]', '', 'g');
begin
  if auth.uid() is null then raise exception 'NOT_MEMBER'; end if;
  if e <> '' and (char_length(e) > 120 or e !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$') then raise exception 'BAD_EMAIL'; end if;
  if char_length(p) > 20 then raise exception 'BAD_PHONE'; end if;
  update profiles set contact_email = e, phone = p where id = auth.uid();
end $$;
revoke execute on function public.set_my_contact(text, text) from public, anon;
grant execute on function public.set_my_contact(text, text) to authenticated;
notify pgrst, 'reload schema';
