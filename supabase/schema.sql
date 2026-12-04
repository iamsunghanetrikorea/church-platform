-- 평신도 배움터: Supabase 스키마와 권한 정책
-- Supabase 대시보드 > SQL Editor 에 전체를 붙여 넣고 한 번 실행합니다.
-- 모든 권한은 여기(서버)에서 검증합니다. 화면 쪽 검사는 안내용일 뿐입니다.

-- ---------------------------------------------------------------- 표
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  role text not null default 'member' check (role in ('member', 'leader', 'admin')),
  status text not null default 'pending' check (status in ('pending', 'active', 'inactive')),
  created_at timestamptz not null default now()
);

create table public.programs (
  id text primary key,
  name text not null,
  description text not null default '',
  icon text not null default 'book',
  sort_order int not null default 0,
  active boolean not null default true,
  manager_id uuid references public.profiles (id) on delete set null
);

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  category text not null,
  type text not null,
  program_id text references public.programs (id) on delete set null,
  author text not null default '',
  target text not null default '',
  verses text not null default '',
  owner_id uuid not null default auth.uid() references public.profiles (id),
  rights text not null default '',
  visibility text not null default '교회 회원' check (visibility in ('전체 공개', '교회 회원', '승인된 신청자', '교사 전용', '관리자 전용')),
  access text not null default 'instant' check (access in ('instant', 'approval')),
  status text not null default '임시저장' check (status in ('임시저장', '검토중', '수정요청', '공개', '비공개', '보관')),
  note text not null default '',
  version int not null default 1,
  approver_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 본문, 주소, 파일 위치는 따로 둡니다. 목록은 보여도 내용은 승인 전에 읽을 수 없게 하기 위해서입니다.
create table public.resource_contents (
  resource_id uuid primary key references public.resources (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 5000),
  external_url text not null default '' check (external_url = '' or external_url ~ '^https?://'),
  storage_key text not null default '',
  file_name text not null default ''
);

create table public.resource_requests (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  status text not null default '신청' check (status in ('신청', '승인', '반려', '취소')),
  reason text not null default '',
  requested_at timestamptz not null default now(),
  reviewer_id uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz
);
create unique index resource_requests_one_active on public.resource_requests (resource_id, user_id) where status in ('신청', '승인');

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  program_id text references public.programs (id) on delete set null,
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '',
  place text not null default '',
  manager_id uuid references public.profiles (id) on delete set null,
  manager_name text not null default '',
  capacity int not null check (capacity > 0),
  start_at date not null,
  end_at date not null,
  registration_deadline date not null,
  status text not null default '모집중',
  created_at timestamptz not null default now()
);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('신청', '승인', '대기', '반려', '취소', '완료')),
  reason text not null default '',
  requested_at timestamptz not null default now(),
  reviewer_id uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz
);
create unique index enrollments_one_active on public.enrollments (course_id, user_id) where status in ('신청', '승인', '대기');

create table public.learning_progress (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  resource_id uuid not null references public.resources (id) on delete cascade,
  completion_status text not null default '완료',
  updated_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);

create table public.favorites (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  resource_id uuid not null references public.resources (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);

create table public.recent_views (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  resource_id uuid not null references public.resources (id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);

create table public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 60),
  body text not null check (char_length(body) between 1 and 500),
  visibility text not null default '전체 공개',
  published_at timestamptz not null default now()
);

-- 변경 이력. 이름이나 연락처 같은 개인정보는 남기지 않고 대상 식별값만 남깁니다.
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  target text not null default '',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- 권한 확인 함수
create function public.is_member() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active');
$$;
create function public.is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active' and role in ('leader', 'admin'));
$$;
create function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active' and role = 'admin');
$$;

create function public.can_see(p_status text, p_visibility text, p_owner uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(case
    when p_status <> '공개' then p_owner = auth.uid() or is_staff()
    when p_visibility = '전체 공개' then true
    when p_visibility = '교사 전용' then is_staff()
    when p_visibility = '관리자 전용' then is_admin()
    else is_member()
  end, false);
$$;

create function public.can_open(p_resource uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from resources r
    where r.id = p_resource
      and can_see(r.status, r.visibility, r.owner_id)
      and (r.access = 'instant' or r.owner_id = auth.uid() or is_staff()
           or exists (select 1 from resource_requests q where q.resource_id = r.id and q.user_id = auth.uid() and q.status = '승인'))
  );
$$;

create function public.can_edit(p_resource uuid) returns boolean language sql stable security definer set search_path = public as $$
  select is_member() and exists (select 1 from resources r where r.id = p_resource and (r.owner_id = auth.uid() or is_staff()));
$$;

create function public.try_uuid(p text) returns uuid language plpgsql immutable as $$
begin
  return p::uuid;
exception when others then
  return null;
end $$;

create function public.audit(p_action text, p_target text) returns void language sql security definer set search_path = public as $$
  insert into audit_logs (actor_id, action, target) values (auth.uid(), p_action, coalesce(p_target, ''));
$$;
revoke execute on function public.audit(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- 트리거
-- 가입하면 회원 정보가 '승인 대기' 상태로 만들어집니다.
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), '새 회원'), 40));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create function public.profiles_audit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role or new.status is distinct from old.status then
    perform audit('회원 구분 변경: ' || new.role || ', ' || new.status, new.id::text);
  end if;
  return new;
end $$;
create trigger profiles_audit after update on public.profiles for each row execute function public.profiles_audit();

-- 일반 성도가 올리거나 고친 자료는 항상 '임시저장' 또는 '검토중'이 됩니다. 공개는 담당자만 할 수 있습니다.
create function public.resources_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.owner_id := old.owner_id;
    new.created_at := old.created_at;
    new.version := old.version + 1;
    new.updated_at := now();
  end if;
  if auth.uid() is null then
    return new; -- SQL Editor 등 서버 쪽 작업
  end if;
  if is_staff() then
    if new.visibility = '관리자 전용' and not is_admin() then new.visibility := '교사 전용'; end if;
    if new.status = '공개' and (tg_op = 'INSERT' or old.status <> '공개') then new.approver_id := auth.uid(); end if;
  else
    if new.visibility in ('교사 전용', '관리자 전용') then new.visibility := '교회 회원'; end if;
    new.status := case when new.status = '임시저장' then '임시저장' else '검토중' end;
    new.approver_id := null;
    new.note := case when tg_op = 'UPDATE' then old.note else '' end;
  end if;
  return new;
end $$;
create trigger resources_guard before insert or update on public.resources for each row execute function public.resources_guard();

create function public.resources_audit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    perform audit('자료 상태: ' || new.status, new.id::text);
  end if;
  return new;
end $$;
create trigger resources_audit after insert or update on public.resources for each row execute function public.resources_audit();

-- 일반 성도가 공개된 자료의 내용을 바꾸면 다시 검토를 받습니다.
create function public.contents_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_staff() then
    update resources set status = '검토중' where id = new.resource_id and status = '공개';
  end if;
  return new;
end $$;
create trigger contents_guard after insert or update on public.resource_contents for each row execute function public.contents_guard();

create function public.requests_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.resource_id := old.resource_id;
  new.user_id := old.user_id;
  new.requested_at := old.requested_at;
  if new.status is distinct from old.status then
    if new.status in ('승인', '반려') then
      if old.status <> '신청' then raise exception 'NOT_PENDING'; end if;
      if new.status = '반려' and trim(new.reason) = '' then raise exception 'REASON_REQUIRED'; end if;
      new.reviewer_id := auth.uid();
      new.reviewed_at := now();
    end if;
    perform audit('교재 신청 ' || new.status, new.id::text);
  end if;
  return new;
end $$;
create trigger requests_guard before update on public.resource_requests for each row execute function public.requests_guard();

-- ---------------------------------------------------------------- 교육 신청 (정원 확인은 한 번에 한 건씩 처리)
create function public.seoul_today() returns date language sql stable as $$ select (now() at time zone 'Asia/Seoul')::date; $$;

create function public.enroll(p_course uuid) returns text language plpgsql security definer set search_path = public as $$
declare
  c courses; n int; st text;
begin
  if not is_member() then raise exception 'NOT_MEMBER'; end if;
  select * into c from courses where id = p_course for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if seoul_today() > c.registration_deadline then raise exception 'CLOSED'; end if;
  if exists (select 1 from enrollments where course_id = p_course and user_id = auth.uid() and status in ('신청', '승인', '대기')) then
    raise exception 'DUPLICATE';
  end if;
  select count(*) into n from enrollments where course_id = p_course and status = '승인';
  st := case when n >= c.capacity then '대기' else '신청' end;
  insert into enrollments (course_id, user_id, status) values (p_course, auth.uid(), st);
  perform audit('교육 ' || st, p_course::text);
  return st;
end $$;

create function public.cancel_enrollment(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare
  e enrollments; w uuid;
begin
  select * into e from enrollments where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if e.user_id <> auth.uid() and not is_staff() then raise exception 'FORBIDDEN'; end if;
  perform 1 from courses where id = e.course_id for update;
  select * into e from enrollments where id = p_id for update;
  if e.status not in ('신청', '승인', '대기') then raise exception 'NOT_ACTIVE'; end if;
  update enrollments set status = '취소' where id = p_id;
  if e.status = '승인' then
    select id into w from enrollments where course_id = e.course_id and status = '대기' order by requested_at limit 1;
    if w is not null then
      update enrollments set status = '신청' where id = w;
      perform audit('대기자 순서 올림', w::text);
    end if;
  end if;
  perform audit('교육 신청 취소', p_id::text);
end $$;

create function public.review_enrollment(p_id uuid, p_action text, p_reason text default '') returns void language plpgsql security definer set search_path = public as $$
declare
  e enrollments; c courses; n int;
begin
  if not is_staff() then raise exception 'FORBIDDEN'; end if;
  select * into e from enrollments where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into c from courses where id = e.course_id for update;
  select * into e from enrollments where id = p_id for update;
  if p_action = 'approve' then
    if e.status not in ('신청', '대기') then raise exception 'NOT_PENDING'; end if;
    select count(*) into n from enrollments where course_id = c.id and status = '승인';
    if n >= c.capacity then raise exception 'FULL'; end if;
    update enrollments set status = '승인', reviewer_id = auth.uid(), reviewed_at = now() where id = p_id;
  elsif p_action = 'reject' then
    if e.status not in ('신청', '대기') then raise exception 'NOT_PENDING'; end if;
    if trim(coalesce(p_reason, '')) = '' then raise exception 'REASON_REQUIRED'; end if;
    update enrollments set status = '반려', reason = left(p_reason, 200), reviewer_id = auth.uid(), reviewed_at = now() where id = p_id;
  elsif p_action = 'complete' then
    if e.status <> '승인' then raise exception 'NOT_PENDING'; end if;
    update enrollments set status = '완료', reviewer_id = auth.uid(), reviewed_at = now() where id = p_id;
  else
    raise exception 'BAD_ACTION';
  end if;
  perform audit('교육 신청 ' || p_action, p_id::text);
end $$;

-- 다른 성도의 신청 내용은 보여 주지 않고, 과정별 확정 인원 수만 알려 줍니다.
create function public.course_counts() returns table (course_id uuid, approved int) language sql stable security definer set search_path = public as $$
  select e.course_id, count(*)::int from enrollments e where e.status = '승인' group by e.course_id;
$$;

-- 본인 이름만 바꾸는 전용 함수. 구분과 상태는 바꿀 수 없습니다.
create or replace function public.set_my_name(p_name text) returns void language plpgsql security definer set search_path = public as $$
declare
  v text := trim(coalesce(p_name, ''));
begin
  if auth.uid() is null then raise exception 'NOT_MEMBER'; end if;
  if char_length(v) < 1 or char_length(v) > 40 then raise exception 'BAD_NAME'; end if;
  update profiles set name = v where id = auth.uid();
end $$;
revoke execute on function public.set_my_name(text) from public, anon;
grant execute on function public.set_my_name(text) to authenticated;

revoke execute on function public.enroll(uuid), public.cancel_enrollment(uuid), public.review_enrollment(uuid, text, text) from public, anon;
grant execute on function public.enroll(uuid), public.cancel_enrollment(uuid), public.review_enrollment(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------- 행 단위 보안 정책
alter table public.profiles enable row level security;
alter table public.programs enable row level security;
alter table public.resources enable row level security;
alter table public.resource_contents enable row level security;
alter table public.resource_requests enable row level security;
alter table public.courses enable row level security;
alter table public.enrollments enable row level security;
alter table public.learning_progress enable row level security;
alter table public.favorites enable row level security;
alter table public.recent_views enable row level security;
alter table public.notices enable row level security;
alter table public.audit_logs enable row level security;

create policy profiles_read on public.profiles for select using (id = auth.uid() or public.is_staff());
create policy profiles_admin_update on public.profiles for update using (public.is_admin()) with check (public.is_admin());

create policy programs_read on public.programs for select using (true);
create policy programs_admin on public.programs for all using (public.is_admin()) with check (public.is_admin());

create policy resources_read on public.resources for select using (public.can_see(status, visibility, owner_id));
create policy resources_insert on public.resources for insert with check (public.is_member() and owner_id = auth.uid());
create policy resources_update on public.resources for update
  using (public.is_staff() or (public.is_member() and owner_id = auth.uid()))
  with check (public.is_staff() or (public.is_member() and owner_id = auth.uid()));
create policy resources_delete on public.resources for delete using (public.is_admin());

create policy contents_read on public.resource_contents for select using (public.can_open(resource_id));
create policy contents_insert on public.resource_contents for insert with check (public.can_edit(resource_id));
create policy contents_update on public.resource_contents for update using (public.can_edit(resource_id)) with check (public.can_edit(resource_id));

create policy requests_read on public.resource_requests for select using (user_id = auth.uid() or public.is_staff());
create policy requests_insert on public.resource_requests for insert with check (
  public.is_member() and user_id = auth.uid() and status = '신청' and reason = '' and reviewer_id is null
  and exists (select 1 from public.resources r where r.id = resource_id and r.status = '공개' and r.access = 'approval'
              and public.can_see(r.status, r.visibility, r.owner_id))
);
create policy requests_cancel on public.resource_requests for update
  using (user_id = auth.uid() and status = '신청') with check (user_id = auth.uid() and status = '취소');
create policy requests_review on public.resource_requests for update
  using (public.is_staff()) with check (public.is_staff());

create policy courses_read on public.courses for select using (true);
create policy courses_admin on public.courses for all using (public.is_admin()) with check (public.is_admin());

-- 교육 신청은 위의 함수(enroll 등)로만 바꿀 수 있습니다. 직접 쓰는 정책은 두지 않습니다.
create policy enrollments_read on public.enrollments for select using (user_id = auth.uid() or public.is_staff());

create policy progress_own on public.learning_progress for all using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_open(resource_id));
create policy favorites_own on public.favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy recent_own on public.recent_views for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy notices_read on public.notices for select using (true);
create policy notices_admin on public.notices for all using (public.is_admin()) with check (public.is_admin());

create policy audit_read on public.audit_logs for select using (public.is_staff());

-- ---------------------------------------------------------------- 접근 허용 범위 (정책과 함께 적용됩니다)
grant usage on schema public to anon, authenticated;
grant select on public.programs, public.resources, public.resource_contents, public.courses, public.notices to anon;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on public.programs, public.resources, public.courses, public.notices,
  public.learning_progress, public.favorites, public.recent_views to authenticated;
grant insert, update on public.resource_contents, public.resource_requests to authenticated;
grant update on public.profiles to authenticated;

-- ---------------------------------------------------------------- 비공개 파일 저장소 (20MB, 허용 형식만)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resources', 'resources', false, 20971520, array[
  'application/pdf', 'image/jpeg', 'image/png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do nothing;

-- 파일 경로는 '자료 id/파일이름' 입니다. 자료를 열 수 있는 사람만 파일을 받을 수 있습니다.
create policy resources_files_read on storage.objects for select
  using (bucket_id = 'resources' and public.can_open(public.try_uuid((storage.foldername(name))[1])));
create policy resources_files_insert on storage.objects for insert
  with check (bucket_id = 'resources' and public.can_edit(public.try_uuid((storage.foldername(name))[1])));
create policy resources_files_delete on storage.objects for delete
  using (bucket_id = 'resources' and public.can_edit(public.try_uuid((storage.foldername(name))[1])));

-- ---------------------------------------------------------------- 기본 과정 네 가지
insert into public.programs (id, name, description, icon, sort_order) values
  ('p1', '일대일 제자양육', '양육 교재와 영상으로 한 단계씩 함께 배웁니다.', 'people', 1),
  ('p2', 'LMC 교육', '과정별 교재, 강의 영상, 교육 일정을 봅니다.', 'openbook', 2),
  ('p3', '새식구 교육', '교회 소개와 기초 신앙 교재를 봅니다.', 'sprout', 3),
  ('p4', '교회학교', '부서별 교재, 영상, 교사 자료를 봅니다.', 'school', 4);

-- ---------------------------------------------------------------- 아이디 가입과 선택 연락처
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
