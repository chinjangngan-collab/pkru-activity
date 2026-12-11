-- ============================================================================
-- สคริปต์สร้างตารางฐานข้อมูล Supabase (PostgreSQL) สำหรับระบบเก็บชั่วโมงกิจกรรม PKRU
-- วิธีใช้งาน: คัดลอกทั้งหมดไปวางใน Supabase Dashboard -> SQL Editor แล้วกด Run
-- ============================================================================

create table if not exists public.app_settings (
  id text primary key default 'main',
  allowed_domains jsonb not null default '["pkru.ac.th"]'::jsonb,
  admin_username text not null default 'admin@pkru.ac.th',
  admin_display_name text not null default 'เจ้าหน้าที่งานบริการและสวัสดิการนักศึกษา',
  admin_password_hash text not null default 'fa3cfb3f1bb823aa9501f88f1f95f732ee6fef2c3a48be7f1d38037b216a549f',
  semester_term text not null default '2',
  academic_year text not null default '2569',
  current_semester text not null default 'เทอม 2 ปีการศึกษา 2569',
  last_hours_reset_at text not null default '',
  term_reset_count integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.students (
  id text primary key,
  student_id text not null unique,
  full_name text not null,
  email text not null unique,
  phone text not null default '',
  faculty text not null,
  major text not null,
  year text not null default '1',
  avatar text not null default '',
  password_hash text not null,
  hours numeric(10, 2) not null default 0,
  manual_hours_offset numeric(10, 2) not null default 0,
  is_banned boolean not null default false,
  ban_reason text not null default '',
  banned_at text not null default '',
  ban_days integer not null default 0,
  ban_minutes integer not null default 0,
  ban_until text not null default '',
  created_at text not null
);

create table if not exists public.activities (
  id text primary key,
  title text not null,
  category text not null,
  date text not null,
  time text not null default '',
  location text not null,
  hours numeric(10, 2) not null default 3,
  max_participants integer not null default 0,
  status text not null default 'open',
  semester_term text not null default '',
  academic_year text not null default '',
  term_label text not null default '',
  auto_closed_full boolean not null default false,
  description text not null default '',
  created_at text not null
);

create table if not exists public.records (
  id text primary key,
  student_id text not null references public.students(id) on delete cascade,
  activity_id text references public.activities(id) on delete set null,
  title text not null,
  category text not null default 'กิจกรรมมหาวิทยาลัย',
  date text not null,
  hours numeric(10, 2) not null default 0,
  status text not null default 'pending',
  note text not null default '',
  applicant_student_id text not null default '',
  applicant_name text not null default '',
  applicant_phone text not null default '',
  applicant_email text not null default '',
  applicant_faculty text not null default '',
  applicant_major text not null default '',
  applicant_year text not null default '',
  applicant_note text not null default '',
  semester_term text not null default '',
  academic_year text not null default '',
  term_label text not null default '',
  term_archived boolean not null default false,
  archived_at text not null default '',
  archived_term_label text not null default '',
  updated_by text not null default 'student',
  created_at text not null
);

create index if not exists idx_records_student_id on public.records (student_id);
create index if not exists idx_records_activity_id on public.records (activity_id);
create index if not exists idx_records_status on public.records (status);
create index if not exists idx_activities_date on public.activities (date);

create table if not exists public.profile_requests (
  id text primary key,
  student_id text not null references public.students(id) on delete cascade,
  current_email text not null default '',
  current_student_id text not null default '',
  requested_email text not null default '',
  requested_student_id text not null default '',
  reason text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text not null default '',
  reviewed_at text not null default '',
  created_at text not null
);

create index if not exists idx_profile_requests_student_id on public.profile_requests (student_id);
create index if not exists idx_profile_requests_status on public.profile_requests (status);
create unique index if not exists idx_profile_requests_one_pending
  on public.profile_requests (student_id)
  where status = 'pending';

-- เปิด Row Level Security และอนุญาตให้เว็บเชื่อมต่อด้วย Anon Key ได้
alter table public.app_settings enable row level security;
alter table public.students enable row level security;
alter table public.activities enable row level security;
alter table public.records enable row level security;
alter table public.profile_requests enable row level security;

drop policy if exists "pkru_app_settings_all" on public.app_settings;
create policy "pkru_app_settings_all" on public.app_settings
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "pkru_students_all" on public.students;
create policy "pkru_students_all" on public.students
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "pkru_activities_all" on public.activities;
create policy "pkru_activities_all" on public.activities
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "pkru_records_all" on public.records;
create policy "pkru_records_all" on public.records
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "pkru_profile_requests_all" on public.profile_requests;
create policy "pkru_profile_requests_all" on public.profile_requests
  for all to anon, authenticated using (true) with check (true);

grant usage on schema public to anon, authenticated;
grant all on public.app_settings, public.students, public.activities, public.records, public.profile_requests to anon, authenticated;

-- ค่าเริ่มต้นการตั้งค่าระบบ (ไม่มีข้อมูลนักศึกษา กิจกรรม หรือชั่วโมงจำลอง)
insert into public.app_settings (
  id,
  allowed_domains,
  admin_username,
  admin_display_name,
  admin_password_hash,
  semester_term,
  academic_year,
  current_semester,
  last_hours_reset_at,
  term_reset_count
)
values (
  'main',
  '["pkru.ac.th"]'::jsonb,
  'admin@pkru.ac.th',
  'เจ้าหน้าที่งานบริการและสวัสดิการนักศึกษา',
  'fa3cfb3f1bb823aa9501f88f1f95f732ee6fef2c3a48be7f1d38037b216a549f',
  '2',
  '2569',
  'เทอม 2 ปีการศึกษา 2569',
  '',
  0
)
on conflict (id) do nothing;

-- เปิด Supabase Realtime (Postgres Changes) สำหรับทุกตารางเพื่อให้ข้อมูลอัปเดตทันทีข้ามเครื่อง/แท็บ
alter table public.app_settings replica identity full;
alter table public.students replica identity full;
alter table public.activities replica identity full;
alter table public.records replica identity full;
alter table public.profile_requests replica identity full;

do $$
declare
  tbl text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach tbl in array array['app_settings', 'students', 'activities', 'records', 'profile_requests'] loop
      begin
        execute format('alter publication supabase_realtime add table public.%I', tbl);
    exception
      when duplicate_object then null;
    end;
  end loop;
  end if;
end $$;

-- ============================================================================
-- ป้องกันข้อมูลซ้ำ + คำนวณชั่วโมงและสถานะเต็มอัตโนมัติระดับฐานข้อมูล (ACID / Concurrent-safe)
-- ============================================================================

-- 1) ล้างรายการสมัครซ้ำซ้อนที่อาจค้างอยู่ก่อนสร้าง Unique Index (คงรายการสถานะดีที่สุดไว้)
with ranked as (
  select
    id,
    row_number() over (
      partition by student_id, activity_id
      order by
        case status
          when 'approved' then 1
          when 'registered' then 2
          when 'pending' then 3
          else 4
        end asc,
        created_at asc,
        id asc
    ) as rn
  from public.records
  where activity_id is not null and status <> 'rejected'
)
delete from public.records r
using ranked k
where r.id = k.id and k.rn > 1;

create unique index if not exists idx_records_unique_active_student_activity
  on public.records (student_id, activity_id)
  where activity_id is not null and status <> 'rejected';

-- 2) ฟังก์ชันคำนวณชั่วโมงสะสมและสถานะเปิด/ปิดรับสมัครจากข้อมูลจริงในฐานข้อมูล
create or replace function public.pkru_recompute_student_hours(p_student_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_approved numeric(10, 2) := 0;
  v_offset numeric(10, 2) := 0;
  v_total numeric(10, 2) := 0;
begin
  if coalesce(p_student_id, '') = '' then
    return;
  end if;

  select coalesce(manual_hours_offset, 0)
    into v_offset
  from public.students
  where id = p_student_id
  for update;

  if not found then
    return;
  end if;

  select coalesce(round(sum(hours)::numeric, 2), 0)
    into v_approved
  from public.records
  where student_id = p_student_id
    and status = 'approved'
    and not term_archived;

  v_total := greatest(0, round((v_approved + v_offset)::numeric, 2));
  update public.students
     set hours = v_total
   where id = p_student_id
     and hours is distinct from v_total;
end;
$$;

create or replace function public.pkru_recompute_activity_capacity(p_activity_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_act public.activities%rowtype;
  v_count integer := 0;
  v_next_status text;
  v_next_auto boolean;
begin
  if coalesce(p_activity_id, '') = '' then
    return;
  end if;

  select * into v_act
  from public.activities
  where id = p_activity_id
  for update;

  if not found or v_act.status = 'completed' then
    return;
  end if;

  select count(*)::integer into v_count
  from public.records
  where activity_id = p_activity_id
    and status <> 'rejected';

  v_next_status := v_act.status;
  v_next_auto := coalesce(v_act.auto_closed_full, false);

  if v_act.status = 'open' and coalesce(v_act.max_participants, 0) > 0 and v_count >= v_act.max_participants then
    v_next_status := 'closed';
    v_next_auto := true;
  elsif v_act.status = 'closed' and v_next_auto and (coalesce(v_act.max_participants, 0) <= 0 or v_count < v_act.max_participants) then
    v_next_status := 'open';
    v_next_auto := false;
  end if;

  if v_act.status is distinct from v_next_status or v_act.auto_closed_full is distinct from v_next_auto then
    update public.activities
       set status = v_next_status,
           auto_closed_full = v_next_auto
     where id = p_activity_id;
  end if;
end;
$$;

create or replace function public.pkru_trg_sync_from_records()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.pkru_recompute_student_hours(new.student_id);
    if new.activity_id is not null then
      perform public.pkru_recompute_activity_capacity(new.activity_id);
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    perform public.pkru_recompute_student_hours(old.student_id);
    if old.activity_id is not null then
      perform public.pkru_recompute_activity_capacity(old.activity_id);
    end if;
    return old;
  else
    if old.student_id is distinct from new.student_id then
      perform public.pkru_recompute_student_hours(old.student_id);
    end if;
    perform public.pkru_recompute_student_hours(new.student_id);
    if old.activity_id is not null and old.activity_id is distinct from new.activity_id then
      perform public.pkru_recompute_activity_capacity(old.activity_id);
    end if;
    if new.activity_id is not null then
      perform public.pkru_recompute_activity_capacity(new.activity_id);
    end if;
    return new;
  end if;
end;
$$;

drop trigger if exists trg_pkru_records_sync on public.records;
create trigger trg_pkru_records_sync
  after insert or update or delete on public.records
  for each row execute function public.pkru_trg_sync_from_records();

create or replace function public.pkru_trg_sync_from_activities()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if pg_trigger_depth() <= 1 and new.status <> 'completed' then
    perform public.pkru_recompute_activity_capacity(new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_pkru_activities_sync on public.activities;
create trigger trg_pkru_activities_sync
  after insert or update of max_participants, status on public.activities
  for each row execute function public.pkru_trg_sync_from_activities();

create or replace function public.pkru_trg_sync_from_students()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if pg_trigger_depth() <= 1 and old.manual_hours_offset is distinct from new.manual_hours_offset then
    perform public.pkru_recompute_student_hours(new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_pkru_students_sync on public.students;
create trigger trg_pkru_students_sync
  after update of manual_hours_offset on public.students
  for each row execute function public.pkru_trg_sync_from_students();

-- 3) RPC สมัครเข้าร่วมกิจกรรมแบบ Atomic (ล็อกแถวกิจกรรม/นักศึกษา ป้องกันสมัครซ้ำหรือเกินจำนวนเมื่อเข้าพร้อมกันหลายคน)
create or replace function public.pkru_join_activity(
  p_record_id text,
  p_student_id text,
  p_activity_id text,
  p_app_stu_id text,
  p_app_name text,
  p_app_phone text,
  p_app_email text,
  p_app_faculty text,
  p_app_major text,
  p_app_year text,
  p_app_note text,
  p_sem_term text,
  p_acad_year text,
  p_term_label text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stu public.students%rowtype;
  v_act public.activities%rowtype;
  v_rec public.records%rowtype;
  v_until timestamptz;
  v_count integer := 0;
  v_now_iso text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  select * into v_stu
  from public.students
  where id = p_student_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'ไม่พบข้อมูลนักศึกษา');
  end if;

  if v_stu.is_banned and coalesce(v_stu.ban_until, '') <> '' then
    begin
      v_until := v_stu.ban_until::timestamptz;
    exception when others then
      v_until := null;
    end;
    if v_until is not null and now() >= v_until then
      update public.students
         set is_banned = false,
             ban_reason = '',
             banned_at = '',
             ban_days = 0,
             ban_minutes = 0,
             ban_until = ''
       where id = p_student_id;
      v_stu.is_banned := false;
      v_stu.ban_reason := '';
      v_stu.banned_at := '';
      v_stu.ban_days := 0;
      v_stu.ban_minutes := 0;
      v_stu.ban_until := '';
    end if;
  end if;

  if v_stu.is_banned then
    return jsonb_build_object('ok', false, 'banned', true, 'student', to_jsonb(v_stu));
  end if;

  select * into v_act
  from public.activities
  where id = p_activity_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'ไม่พบกิจกรรมที่เลือก');
  end if;

  if v_act.status <> 'open' then
    return jsonb_build_object(
      'ok', false,
      'error', case when v_act.auto_closed_full then 'กิจกรรมนี้มีผู้สมัครครบจำนวนและปิดรับสมัครแล้ว' else 'กิจกรรมนี้ปิดรับสมัครแล้ว' end
    );
  end if;

  if exists (
    select 1 from public.records
    where student_id = p_student_id
      and activity_id = p_activity_id
      and status <> 'rejected'
  ) then
    return jsonb_build_object('ok', false, 'error', 'คุณได้ลงทะเบียนเข้าร่วมกิจกรรมนี้แล้ว');
  end if;

  select count(*)::integer into v_count
  from public.records
  where activity_id = p_activity_id
    and status <> 'rejected';

  if coalesce(v_act.max_participants, 0) > 0 and v_count >= v_act.max_participants then
    update public.activities
       set status = 'closed',
           auto_closed_full = true
     where id = p_activity_id;
    return jsonb_build_object('ok', false, 'error', 'กิจกรรมนี้มีผู้สมัครเต็มจำนวนแล้ว');
  end if;

  update public.students
     set phone = coalesce(nullif(p_app_phone, ''), phone)
   where id = p_student_id;

  begin
    insert into public.records (
      id, student_id, activity_id, title, category, date, hours, status, note,
      applicant_student_id, applicant_name, applicant_phone, applicant_email,
      applicant_faculty, applicant_major, applicant_year, applicant_note,
      semester_term, academic_year, term_label, term_archived, archived_at, archived_term_label,
      updated_by, created_at
    )
    values (
      p_record_id, p_student_id, v_act.id, v_act.title, v_act.category, v_act.date,
      coalesce(v_act.hours, 0), 'pending', 'สมัครเข้าร่วมกิจกรรมแล้ว รอแอดมินอนุมัติ',
      p_app_stu_id, p_app_name, p_app_phone, coalesce(nullif(p_app_email, ''), v_stu.email),
      p_app_faculty, p_app_major, coalesce(nullif(p_app_year, ''), v_stu.year), coalesce(p_app_note, ''),
      coalesce(nullif(v_act.semester_term, ''), p_sem_term),
      coalesce(nullif(v_act.academic_year, ''), p_acad_year),
      coalesce(nullif(v_act.term_label, ''), p_term_label),
      false, '', '', 'student', v_now_iso
    )
    returning * into v_rec;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'คุณได้ลงทะเบียนเข้าร่วมกิจกรรมนี้แล้ว');
  end;

  select * into v_act from public.activities where id = p_activity_id;
  return jsonb_build_object('ok', true, 'record', to_jsonb(v_rec), 'activity', to_jsonb(v_act));
end;
$$;

-- 4) RPC ยกเลิกคำขอสมัคร (Atomic + คืนที่นั่งเปิดรับสมัครอัตโนมัติ)
create or replace function public.pkru_cancel_registration(
  p_student_id text,
  p_record_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rec public.records%rowtype;
  v_act_date text;
  v_today_th date := (now() at time zone 'Asia/Bangkok')::date;
begin
  select * into v_rec
  from public.records
  where id = p_record_id and student_id = p_student_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'ไม่พบรายการลงทะเบียน');
  end if;

  if v_rec.status not in ('pending', 'registered') then
    return jsonb_build_object('ok', false, 'error', 'ไม่สามารถยกเลิกกิจกรรมที่ทำกิจกรรมสำเร็จแล้วได้');
  end if;

  if v_rec.activity_id is not null then
    select date into v_act_date
    from public.activities
    where id = v_rec.activity_id;
  end if;
  v_act_date := left(coalesce(nullif(v_act_date, ''), v_rec.date, ''), 10);

  if v_act_date ~ '^\d{4}-\d{2}-\d{2}$' and v_today_th >= v_act_date::date then
    return jsonb_build_object('ok', false, 'error', 'ถึงวันจัดกิจกรรมแล้ว ไม่สามารถยกเลิกได้ (ยกเลิกได้เฉพาะก่อนถึงวันกิจกรรม)');
  end if;

  delete from public.records where id = p_record_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- 5) RPC ปรับชั่วโมงรายบุคคล (Atomic, ไม่ทับรายการเช็คชื่อที่เพิ่งเข้ามาพร้อมกัน)
create or replace function public.pkru_set_student_hours(
  p_student_id text,
  p_hours numeric
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stu public.students%rowtype;
  v_val numeric(10, 2);
  v_approved numeric(10, 2) := 0;
  v_offset numeric(10, 2) := 0;
begin
  v_val := round(coalesce(p_hours, 0)::numeric, 2);
  if v_val < 0 then
    return jsonb_build_object('ok', false, 'error', 'จำนวนชั่วโมงต้องเป็นตัวเลขที่ไม่ติดลบ');
  end if;

  select * into v_stu
  from public.students
  where id = p_student_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'ไม่พบนักศึกษา');
  end if;

  select coalesce(round(sum(hours)::numeric, 2), 0)
    into v_approved
  from public.records
  where student_id = p_student_id
    and status = 'approved'
    and not term_archived;

  v_offset := round((v_val - v_approved)::numeric, 2);
  update public.students
     set hours = v_val,
         manual_hours_offset = v_offset
   where id = p_student_id
   returning * into v_stu;

  return jsonb_build_object('ok', true, 'student', to_jsonb(v_stu));
end;
$$;

-- 6) RPC อัปเดตสถานะผู้สมัครแบบกลุ่ม / ทั้งกิจกรรม
create or replace function public.pkru_batch_update_records(
  p_record_ids text[],
  p_status text,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
  v_skipped integer := 0;
  v_default_note text;
begin
  if p_record_ids is null or array_length(p_record_ids, 1) is null then
    return jsonb_build_object('ok', false, 'error', 'กรุณาเลือกรายการนักศึกษาอย่างน้อย 1 คน');
  end if;

  v_default_note := case p_status
    when 'registered' then 'แอดมินอนุมัติสมัครแล้ว (รอเช็คชื่อหลังจบงาน)'
    when 'approved' then 'เช็คชื่อหลังจบงานเรียบร้อยแล้ว'
    when 'rejected' then 'ไม่อนุมัติ / ไม่ผ่านการเข้าร่วมกิจกรรม'
    else ''
  end;

  perform 1
  from public.students s
  where s.id in (
    select distinct r.student_id from public.records r where r.id = any(p_record_ids)
  )
  order by s.id
  for update;

  perform 1
  from public.activities a
  where a.id in (
    select distinct r.activity_id from public.records r where r.id = any(p_record_ids) and r.activity_id is not null
  )
  order by a.id
  for update;

  if p_status = 'registered' then
    select count(*)::integer into v_skipped
    from public.records r
    join public.students s on s.id = r.student_id
    where r.id = any(p_record_ids) and s.is_banned;
  end if;

  update public.records r
     set status = p_status,
         note = coalesce(nullif(btrim(coalesce(p_note, '')), ''), nullif(v_default_note, ''), r.note),
         updated_by = 'admin'
  from public.students s
  where r.student_id = s.id
    and r.id = any(p_record_ids)
    and (p_status <> 'registered' or not s.is_banned);

  get diagnostics v_count = row_count;

  if v_count = 0 and v_skipped > 0 then
    return jsonb_build_object('ok', false, 'error', 'ไม่สามารถอนุมัติสมัครให้นักศึกษาที่ถูกแบนอยู่ได้ กรุณาปลดแบนก่อน');
  end if;

  return jsonb_build_object('ok', true, 'count', v_count, 'skippedBanned', v_skipped);
end;
$$;

create or replace function public.pkru_approve_or_complete_activity(
  p_activity_id text,
  p_mode text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_act public.activities%rowtype;
  v_count integer := 0;
begin
  select * into v_act
  from public.activities
  where id = p_activity_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'ไม่พบกิจกรรม');
  end if;

  perform 1
  from public.students s
  where s.id in (
    select distinct r.student_id from public.records r where r.activity_id = p_activity_id
  )
  order by s.id
  for update;

  if p_mode = 'approve_all' then
    update public.records r
       set status = 'registered',
           hours = coalesce(v_act.hours, r.hours),
           note = 'แอดมินอนุมัติสมัครแล้ว (รอเช็คชื่อหลังจบงาน)',
           updated_by = 'admin'
    from public.students s
    where r.student_id = s.id
      and r.activity_id = p_activity_id
      and r.status = 'pending'
      and not s.is_banned;
    get diagnostics v_count = row_count;
    return jsonb_build_object('ok', true, 'count', v_count);
  elsif p_mode = 'complete_all' then
    update public.records r
       set status = 'approved',
           hours = coalesce(v_act.hours, r.hours),
           note = 'เช็คชื่อหลังจบงานเรียบร้อยแล้ว',
           updated_by = 'admin'
     where r.activity_id = p_activity_id
       and r.status = 'registered';
    get diagnostics v_count = row_count;
    return jsonb_build_object('ok', true, 'count', v_count);
  end if;

  return jsonb_build_object('ok', false, 'error', 'โหมดไม่ถูกต้อง');
end;
$$;

-- 7) RPC รีเซ็ตชั่วโมง/เริ่มภาคเรียนใหม่แบบ Transaction เดียว (ไม่เกิดครึ่งๆ กลางๆ ขณะคนใช้งานเยอะ)
create or replace function public.pkru_reset_semester(
  p_password_hash text,
  p_semester_term text,
  p_academic_year text,
  p_term_label text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_set public.app_settings%rowtype;
  v_stored_hash text;
  v_now_iso text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_archived integer := 0;
  v_reset integer := 0;
begin
  select * into v_set
  from public.app_settings
  where id = 'main'
  for update;

  if not found then
    v_stored_hash := 'fa3cfb3f1bb823aa9501f88f1f95f732ee6fef2c3a48be7f1d38037b216a549f';
  else
    v_stored_hash := lower(btrim(coalesce(v_set.admin_password_hash, '')));
    if v_stored_hash = ''
       or v_stored_hash = '1223'
       or v_stored_hash = 'bad37803e50c60fec774a7aeac4946e2594203f49d4c7237f3fa16b23ba48b79'
       or v_stored_hash !~ '^[a-f0-9]{64}$' then
      v_stored_hash := 'fa3cfb3f1bb823aa9501f88f1f95f732ee6fef2c3a48be7f1d38037b216a549f';
    end if;
  end if;

  if lower(btrim(coalesce(p_password_hash, ''))) <> v_stored_hash then
    return jsonb_build_object('ok', false, 'error', 'รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง ไม่สามารถรีเซ็ตชั่วโมงได้');
  end if;

  perform 1 from public.students order by id for update;

  update public.records
     set term_archived = true,
         archived_at = v_now_iso,
         archived_term_label = coalesce(
           nullif(archived_term_label, ''),
           nullif(term_label, ''),
           nullif(v_set.current_semester, ''),
           p_term_label
         )
   where status = 'approved'
     and not term_archived;
  get diagnostics v_archived = row_count;

  update public.students
     set hours = 0,
         manual_hours_offset = 0;
  get diagnostics v_reset = row_count;

  insert into public.app_settings (
    id, allowed_domains, admin_username, admin_display_name, admin_password_hash,
    semester_term, academic_year, current_semester, last_hours_reset_at, term_reset_count, updated_at
  )
  values (
    'main',
    coalesce(v_set.allowed_domains, '["pkru.ac.th"]'::jsonb),
    coalesce(nullif(v_set.admin_username, ''), 'admin@pkru.ac.th'),
    coalesce(nullif(v_set.admin_display_name, ''), 'เจ้าหน้าที่งานบริการและสวัสดิการนักศึกษา'),
    v_stored_hash,
    p_semester_term,
    p_academic_year,
    p_term_label,
    v_now_iso,
    coalesce(v_set.term_reset_count, 0) + 1,
    now()
  )
  on conflict (id) do update
  set semester_term = excluded.semester_term,
      academic_year = excluded.academic_year,
      current_semester = excluded.current_semester,
      last_hours_reset_at = excluded.last_hours_reset_at,
      term_reset_count = excluded.term_reset_count,
      updated_at = excluded.updated_at;

  return jsonb_build_object('ok', true, 'resetStudentsCount', v_reset, 'archivedRecordsCount', v_archived);
end;
$$;

grant execute on function
  public.pkru_recompute_student_hours(text),
  public.pkru_recompute_activity_capacity(text),
  public.pkru_join_activity(text, text, text, text, text, text, text, text, text, text, text, text, text, text),
  public.pkru_cancel_registration(text, text),
  public.pkru_set_student_hours(text, numeric),
  public.pkru_batch_update_records(text[], text, text),
  public.pkru_approve_or_complete_activity(text, text),
  public.pkru_reset_semester(text, text, text, text)
to anon, authenticated;

-- 8) ตั้งค่า Supabase Storage Bucket (avatars) เพื่อเก็บรูปโปรไฟล์นอกตารางหลัก ลดภาระฐานข้อมูล
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('avatars', 'avatars', true, 102400, array['image/webp', 'image/jpeg', 'image/png', 'image/gif'])
    on conflict (id) do update
    set public = true,
        file_size_limit = 102400,
        allowed_mime_types = excluded.allowed_mime_types;
  end if;

  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists "pkru_avatars_public_read" on storage.objects';
    execute 'create policy "pkru_avatars_public_read" on storage.objects for select to anon, authenticated using (bucket_id = ''avatars'')';
    execute 'drop policy if exists "pkru_avatars_public_insert" on storage.objects';
    execute 'create policy "pkru_avatars_public_insert" on storage.objects for insert to anon, authenticated with check (bucket_id = ''avatars'')';
    execute 'drop policy if exists "pkru_avatars_public_update" on storage.objects';
    execute 'create policy "pkru_avatars_public_update" on storage.objects for update to anon, authenticated using (bucket_id = ''avatars'') with check (bucket_id = ''avatars'')';
  end if;
exception
  when insufficient_privilege or undefined_table then
    raise notice 'Skipping storage bucket/policy setup (insufficient privilege or storage schema unavailable).';
end $$;

-- 9) Trigger คุมขนาดและรูปแบบรูปโปรไฟล์ระดับฐานข้อมูลตอนลงทะเบียน/อัปเดต
create or replace function public.pkru_trg_guard_student_avatar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.avatar is distinct from old.avatar then
    if coalesce(btrim(new.avatar), '') = '' then
      raise exception 'กรุณาอัปโหลดรูปโปรไฟล์ก่อนลงทะเบียน';
    end if;
    if new.avatar !~* '^(data:image/(webp|jpeg|jpg|png|gif|svg\+xml)|https://[a-z0-9.-]+/storage/v1/object/public/avatars/)' then
      raise exception 'รูปแบบรูปโปรไฟล์ไม่ถูกต้อง';
    end if;
    if char_length(new.avatar) > 65000 then
      raise exception 'ไฟล์รูปโปรไฟล์มีขนาดใหญ่เกินกำหนด กรุณาอัปโหลดใหม่ผ่านหน้าเว็บเพื่อบีบอัดอัตโนมัติ';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_pkru_students_avatar_guard on public.students;
create trigger trg_pkru_students_avatar_guard
  before insert or update of avatar on public.students
  for each row execute function public.pkru_trg_guard_student_avatar();

-- 10) ระบบคำขออนุญาตแก้ไขข้อมูลสำคัญ (อีเมลมหาวิทยาลัย / รหัสนักศึกษา) พร้อมเหตุผลบังคับ
create or replace function public.pkru_submit_profile_request(
  p_req_id text,
  p_student_id text,
  p_requested_email text,
  p_requested_student_id text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stu public.students%rowtype;
  v_req_email text := lower(btrim(coalesce(p_requested_email, '')));
  v_req_stu_id text := btrim(coalesce(p_requested_student_id, ''));
  v_reason text := btrim(coalesce(p_reason, ''));
  v_now text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  select * into v_stu from public.students where id = p_student_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'ไม่พบข้อมูลนักศึกษา');
  end if;

  if v_reason = '' then
    return jsonb_build_object('ok', false, 'error', 'กรุณาระบุเหตุผลในการขอแก้ไขข้อมูล (บังคับกรอก)');
  end if;

  if v_req_email = '' then
    v_req_email := lower(btrim(v_stu.email));
  end if;
  if v_req_stu_id = '' then
    v_req_stu_id := btrim(v_stu.student_id);
  end if;

  if v_req_email = lower(btrim(v_stu.email)) and v_req_stu_id = btrim(v_stu.student_id) then
    return jsonb_build_object('ok', false, 'error', 'กรุณาระบุอีเมลมหาวิทยาลัยหรือรหัสนักศึกษาใหม่ที่แตกต่างจากเดิมอย่างน้อย 1 รายการ');
  end if;

  if exists (select 1 from public.profile_requests where student_id = p_student_id and status = 'pending') then
    return jsonb_build_object('ok', false, 'error', 'คุณมีคำขอแก้ไขข้อมูลที่รอแอดมินพิจารณาอยู่แล้ว');
  end if;

  if v_req_email <> lower(btrim(v_stu.email)) and exists (select 1 from public.students where id <> p_student_id and lower(email) = v_req_email) then
    return jsonb_build_object('ok', false, 'error', 'อีเมลมหาวิทยาลัยใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว');
  end if;

  if v_req_stu_id <> btrim(v_stu.student_id) and exists (select 1 from public.students where id <> p_student_id and student_id = v_req_stu_id) then
    return jsonb_build_object('ok', false, 'error', 'รหัสนักศึกษาใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว');
  end if;

  insert into public.profile_requests (
    id, student_id, current_email, current_student_id, requested_email, requested_student_id, reason, status, admin_note, reviewed_at, created_at
  )
  values (
    p_req_id, p_student_id, v_stu.email, v_stu.student_id, v_req_email, v_req_stu_id, v_reason, 'pending', '', '', v_now
  );

  return jsonb_build_object('ok', true, 'id', p_req_id);
end;
$$;

create or replace function public.pkru_review_profile_request(
  p_req_id text,
  p_decision text,
  p_admin_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.profile_requests%rowtype;
  v_stu public.students%rowtype;
  v_dec text := lower(btrim(coalesce(p_decision, '')));
  v_note text := btrim(coalesce(p_admin_note, ''));
  v_now text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_new_email text;
  v_new_stu_id text;
begin
  if v_dec not in ('approved', 'rejected') then
    return jsonb_build_object('ok', false, 'error', 'ผลการพิจารณาไม่ถูกต้อง');
  end if;

  select * into v_req from public.profile_requests where id = p_req_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'ไม่พบคำขอแก้ไขข้อมูลนี้');
  end if;

  if v_req.status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', 'คำขอนี้ถูกพิจารณาไปแล้ว');
  end if;

  if v_dec = 'approved' then
    select * into v_stu from public.students where id = v_req.student_id for update;
    if not found then
      return jsonb_build_object('ok', false, 'error', 'ไม่พบข้อมูลนักศึกษาเจ้าของคำขอ');
    end if;

    v_new_email := coalesce(nullif(lower(btrim(v_req.requested_email)), ''), lower(btrim(v_stu.email)));
    v_new_stu_id := coalesce(nullif(btrim(v_req.requested_student_id), ''), btrim(v_stu.student_id));

    if exists (select 1 from public.students where id <> v_stu.id and lower(email) = v_new_email) then
      return jsonb_build_object('ok', false, 'error', 'อีเมลมหาวิทยาลัยใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว ไม่สามารถอนุมัติได้');
    end if;
    if exists (select 1 from public.students where id <> v_stu.id and student_id = v_new_stu_id) then
      return jsonb_build_object('ok', false, 'error', 'รหัสนักศึกษาใหม่นี้มีผู้ใช้งานอื่นในระบบแล้ว ไม่สามารถอนุมัติได้');
    end if;

    update public.students
       set email = v_new_email,
           student_id = v_new_stu_id
     where id = v_stu.id;

    update public.records
       set applicant_email = v_new_email,
           applicant_student_id = v_new_stu_id
     where student_id = v_stu.id;
  end if;

  update public.profile_requests
     set status = v_dec,
         admin_note = v_note,
         reviewed_at = v_now
   where id = p_req_id;

  return jsonb_build_object('ok', true, 'status', v_dec);
end;
$$;

create or replace function public.pkru_reset_student_password(
  p_email text,
  p_student_id text,
  p_phone text,
  p_new_password_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stu public.students%rowtype;
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_stu_id text := btrim(coalesce(p_student_id, ''));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]+', '', 'g');
  v_hash text := lower(btrim(coalesce(p_new_password_hash, '')));
begin
  if v_email = '' or v_stu_id = '' or v_phone = '' then
    return jsonb_build_object('ok', false, 'error', 'กรุณากรอกอีเมล รหัสนักศึกษา และเบอร์โทรศัพท์ให้ครบถ้วน');
  end if;
  if v_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'รูปแบบรหัสผ่านใหม่ไม่ถูกต้อง');
  end if;

  select * into v_stu
  from public.students
  where lower(btrim(email)) = v_email
    and btrim(student_id) = v_stu_id
  for update;

  if not found or coalesce(regexp_replace(v_stu.phone, '[^0-9]+', '', 'g'), '') = ''
     or regexp_replace(v_stu.phone, '[^0-9]+', '', 'g') <> v_phone then
    return jsonb_build_object('ok', false, 'error', 'ไม่พบข้อมูลนักศึกษาที่อีเมล รหัสนักศึกษา และเบอร์โทรศัพท์ตรงกัน');
  end if;

  update public.students
     set password_hash = v_hash
   where id = v_stu.id;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function
  public.pkru_submit_profile_request(text, text, text, text, text),
  public.pkru_review_profile_request(text, text, text),
  public.pkru_reset_student_password(text, text, text, text)
to anon, authenticated;

-- ปรับข้อมูลชั่วโมงและสถานะเปิด/ปิดรับสมัครที่มีอยู่ให้ตรงกันทันที
do $$
declare
  r_act record;
  r_stu record;
begin
  for r_act in select id from public.activities loop
    perform public.pkru_recompute_activity_capacity(r_act.id);
  end loop;
  for r_stu in select id from public.students loop
    perform public.pkru_recompute_student_hours(r_stu.id);
  end loop;
end $$;
