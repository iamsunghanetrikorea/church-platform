-- 평신도 배움터: 본인 이름 바꾸기 (이미 schema.sql 을 실행한 프로젝트에 한 번만 추가 실행)
-- 회원 정보는 관리자만 고칠 수 있으므로, 본인 이름만 바꾸는 전용 함수를 둡니다. 구분과 상태는 바꿀 수 없습니다.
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
notify pgrst, 'reload schema';
