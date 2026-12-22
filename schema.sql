-- ระบบเช็กชื่อเข้าแถว ม.2
-- รันไฟล์นี้ใน Supabase Dashboard > SQL Editor

create extension if not exists pgcrypto;

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'viewer')),
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  student_code text not null unique,
  full_name text not null,
  grade text not null default 'ม.2' check (grade = 'ม.2'),
  room text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id),
  attendance_date date not null,
  status text not null check (status in ('มา', 'ขาด', 'ลา', 'มาสาย')),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(student_id, attendance_date)
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  );
$$;

grant execute on function public.is_admin() to authenticated;

alter table public.user_roles enable row level security;
alter table public.students enable row level security;
alter table public.attendance enable row level security;

drop policy if exists "signed-in users can read roles" on public.user_roles;
create policy "users can read own role or admins can read all"
on public.user_roles for select to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "signed-in users can read students" on public.students;
create policy "signed-in users can read students"
on public.students for select to authenticated
using (true);

drop policy if exists "admins can insert students" on public.students;
create policy "admins can insert students"
on public.students for insert to authenticated
with check (public.is_admin());

drop policy if exists "admins can update students" on public.students;
create policy "admins can update students"
on public.students for update to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins can delete students" on public.students;
create policy "admins can delete students"
on public.students for delete to authenticated
using (public.is_admin());

drop policy if exists "signed-in users can read attendance" on public.attendance;
create policy "signed-in users can read attendance"
on public.attendance for select to authenticated
using (true);

drop policy if exists "admins can insert attendance" on public.attendance;
create policy "admins can insert attendance"
on public.attendance for insert to authenticated
with check (public.is_admin());

drop policy if exists "admins can update attendance" on public.attendance;
create policy "admins can update attendance"
on public.attendance for update to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins can delete attendance" on public.attendance;
create policy "admins can delete attendance"
on public.attendance for delete to authenticated
using (public.is_admin());

-- บัญชีที่สมัคร/สร้างใน Authentication จะยังไม่มีสิทธิ์เป็นผู้ดูแล
-- ให้เจ้าของโปรเจกต์เพิ่ม role ผ่าน SQL แบบระบุ UUID ที่ถูกต้องเท่านั้น
