-- PseudoUY · Esquema inicial para Supabase (PostgreSQL + Auth + RLS)
-- Ejecutar completo en el SQL Editor del proyecto Supabase.

create extension if not exists pgcrypto;

-- 1. Perfiles de usuarios (enlazado a auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null,
  group_name text not null default '',
  role text not null default 'student' check (role in ('student', 'teacher')),
  created_at timestamptz not null default now()
);

-- 2. Biblioteca personal de trabajos guardados
create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  code text not null default '',
  profile_name text not null default 'Flexible',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Colección de ejercicios propuestos por docentes
create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  title text not null,
  level text not null default 'Nivel 1 · Básico',
  description text not null default '',
  starter_code text not null default '',
  profile_name text not null default 'Flexible',
  test_cases jsonb not null default '[]'::jsonb,
  ignore_case boolean not null default false,
  published boolean not null default true,
  sort_order integer not null default 100,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Historial de intentos (ejecuciones, autocorrector y entregas de ejercicios)
create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exercise_id uuid references public.exercises(id) on delete set null,
  exercise_title text not null default '',
  work_title text not null default 'sin_titulo.psc',
  code text not null,
  kind text not null default 'run' check (kind in ('run', 'grader', 'submission')),
  status text not null default 'completed' check (status in ('completed', 'passed', 'failed', 'error')),
  passed_cases integer not null default 0,
  total_cases integer not null default 0,
  score_percent integer not null default 0,
  output_preview text not null default '',
  error_message text not null default '',
  profile_name text not null default 'Flexible',
  details jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_works_user_updated on public.works (user_id, updated_at desc);
create index if not exists idx_attempts_user_created on public.attempts (user_id, created_at desc);
create index if not exists idx_attempts_exercise_created on public.attempts (exercise_id, created_at desc);
create index if not exists idx_exercises_published_sort on public.exercises (published, sort_order asc);

-- Helper para consultar rol docente sin recursión en políticas RLS
create or replace function public.is_teacher()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'teacher'
  );
$$;

-- Trigger de actualización de timestamp updated_at
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_works_updated_at on public.works;
create trigger trg_works_updated_at
before update on public.works
for each row execute function public.touch_updated_at();

drop trigger if exists trg_exercises_updated_at on public.exercises;
create trigger trg_exercises_updated_at
before update on public.exercises
for each row execute function public.touch_updated_at();

-- Creación automática de perfil al registrarse (siempre con rol 'student')
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  fallback_name text;
  meta_name text;
  meta_group text;
begin
  fallback_name := coalesce(nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Estudiante');
  meta_name := coalesce(
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'name', '')), ''),
    fallback_name
  );
  meta_group := coalesce(trim(coalesce(new.raw_user_meta_data ->> 'group_name', '')), '');

  insert into public.profiles (id, email, display_name, group_name, role)
  values (new.id, coalesce(new.email, ''), meta_name, meta_group, 'student')
  on conflict (id) do update
    set email = excluded.email,
        display_name = coalesce(nullif(public.profiles.display_name, ''), excluded.display_name);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Backfill para usuarios ya registrados antes de ejecutar este esquema
insert into public.profiles (id, email, display_name, group_name, role)
select
  u.id,
  coalesce(u.email, ''),
  coalesce(
    nullif(trim(coalesce(u.raw_user_meta_data ->> 'display_name', '')), ''),
    nullif(trim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), ''),
    nullif(trim(coalesce(u.raw_user_meta_data ->> 'name', '')), ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
    'Estudiante'
  ),
  coalesce(trim(coalesce(u.raw_user_meta_data ->> 'group_name', '')), ''),
  'student'
from auth.users u
on conflict (id) do nothing;

-- Permisos base (RLS restringe cada fila)
grant usage on schema public to anon, authenticated;
grant select on public.exercises to anon, authenticated;
grant insert, update, delete on public.exercises to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.works to authenticated;
grant select, insert, delete on public.attempts to authenticated;

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.works enable row level security;
alter table public.exercises enable row level security;
alter table public.attempts enable row level security;

-- Políticas de profiles
drop policy if exists "profiles_select_own_or_teacher" on public.profiles;
create policy "profiles_select_own_or_teacher"
on public.profiles for select
to authenticated
using (auth.uid() = id or public.is_teacher());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles for insert
to authenticated
with check (auth.uid() = id and role = 'student');

drop policy if exists "profiles_update_own_keep_role" on public.profiles;
create policy "profiles_update_own_keep_role"
on public.profiles for update
to authenticated
using (auth.uid() = id)
with check (
  auth.uid() = id
  and role = (select p.role from public.profiles p where p.id = auth.uid())
);

-- Políticas de works
drop policy if exists "works_select_own_or_teacher" on public.works;
create policy "works_select_own_or_teacher"
on public.works for select
to authenticated
using (auth.uid() = user_id or public.is_teacher());

drop policy if exists "works_insert_own" on public.works;
create policy "works_insert_own"
on public.works for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "works_update_own" on public.works;
create policy "works_update_own"
on public.works for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "works_delete_own" on public.works;
create policy "works_delete_own"
on public.works for delete
to authenticated
using (auth.uid() = user_id);

-- Políticas de exercises (lectura pública de ejercicios publicados; edición exclusiva docente)
drop policy if exists "exercises_select_published_or_teacher" on public.exercises;
create policy "exercises_select_published_or_teacher"
on public.exercises for select
to anon, authenticated
using (published = true or public.is_teacher());

drop policy if exists "exercises_insert_teacher" on public.exercises;
create policy "exercises_insert_teacher"
on public.exercises for insert
to authenticated
with check (public.is_teacher());

drop policy if exists "exercises_update_teacher" on public.exercises;
create policy "exercises_update_teacher"
on public.exercises for update
to authenticated
using (public.is_teacher())
with check (public.is_teacher());

drop policy if exists "exercises_delete_teacher" on public.exercises;
create policy "exercises_delete_teacher"
on public.exercises for delete
to authenticated
using (public.is_teacher());

-- Políticas de attempts
drop policy if exists "attempts_select_own_or_teacher" on public.attempts;
create policy "attempts_select_own_or_teacher"
on public.attempts for select
to authenticated
using (auth.uid() = user_id or public.is_teacher());

drop policy if exists "attempts_insert_own" on public.attempts;
create policy "attempts_insert_own"
on public.attempts for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "attempts_delete_own_or_teacher" on public.attempts;
create policy "attempts_delete_own_or_teacher"
on public.attempts for delete
to authenticated
using (auth.uid() = user_id or public.is_teacher());

-- Colección inicial de 8 ejercicios de práctica (sincronizada con web/exercises-catalog.mjs)
insert into public.exercises (slug, title, level, description, starter_code, profile_name, test_cases, ignore_case, published, sort_order)
values
  (
    'saludo-personalizado',
    'Saludo personalizado',
    'Nivel 1 · Básico',
    'Lee un nombre desde el teclado y muestra exactamente "Hola" seguido del nombre (por ejemplo: Hola Ana).',
    E'Algoritmo SaludoPersonalizado\n  Definir nombre Como Cadena\n  Leer nombre\n  // Completa para mostrar: Hola <nombre>\n  Escribir nombre\nFinAlgoritmo',
    'Flexible',
    '[{"name":"Saludo a Ana","input":"Ana","expected":"Hola Ana"},{"name":"Saludo a Mateo","input":"Mateo","expected":"Hola Mateo"}]'::jsonb,
    false,
    true,
    10
  ),
  (
    'promedio-dos-notas',
    'Promedio de dos notas',
    'Nivel 1 · Básico',
    'Solicita dos notas numéricas y escribe "Promedio:" seguido del promedio aritmético de ambas.',
    E'Algoritmo PromedioDosNotas\n  Definir nota1, nota2, prom Como Real\n  Leer nota1\n  Leer nota2\n  // Calcula el promedio entre nota1 y nota2\n  prom <- 0\n  Escribir "Promedio:", prom\nFinAlgoritmo',
    'Flexible',
    '[{"name":"Notas enteras","input":"8\n10","expected":"Promedio: 9"},{"name":"Notas con decimal","input":"7\n8","expected":"Promedio: 7.5"}]'::jsonb,
    false,
    true,
    20
  ),
  (
    'clasificar-par-impar',
    'Par o impar',
    'Nivel 2 · Condicionales',
    'Lee un número entero e imprime "<n> es par" si es divisible por 2, o "<n> es impar" en caso contrario.',
    E'Algoritmo ClasificarParImpar\n  Definir numero Como Entero\n  Leer numero\n  // Usa MOD 2 = 0 para decidir si escribir "es par" o "es impar"\nFinAlgoritmo',
    'Flexible',
    '[{"name":"Número par","input":"8","expected":"8 es par"},{"name":"Número impar","input":"7","expected":"7 es impar"},{"name":"Cero es par","input":"0","expected":"0 es par"}]'::jsonb,
    false,
    true,
    30
  ),
  (
    'mayor-de-tres',
    'Mayor de tres números',
    'Nivel 2 · Condicionales',
    'Lee tres valores numéricos (uno por línea) e imprime únicamente el mayor de los tres.',
    E'Algoritmo MayorDeTres\n  Definir a, b, c, mayor Como Real\n  Leer a\n  Leer b\n  Leer c\n  mayor <- a\n  // Compara con b y c para actualizar mayor y luego muéstralo\n  Escribir mayor\nFinAlgoritmo',
    'Flexible',
    '[{"name":"Segundo es mayor","input":"3\n9\n5","expected":"9"},{"name":"Primero es mayor","input":"12\n4\n7","expected":"12"},{"name":"Negativos","input":"-5\n-2\n-8","expected":"-2"}]'::jsonb,
    false,
    true,
    40
  ),
  (
    'tabla-multiplicar',
    'Tabla de multiplicar del 1 al 10',
    'Nivel 3 · Ciclos',
    'Lee un entero n e imprime su tabla del 1 al 10 con el formato exacto "n x i = resultado" en cada línea.',
    E'Algoritmo TablaMultiplicar\n  Definir n, i Como Entero\n  Leer n\n  // Usa Para i <- 1 Hasta 10 Hacer para mostrar n, "x", i, "=", n * i\nFinAlgoritmo',
    'Flexible',
    '[{"name":"Tabla del 3","input":"3","expected":"3 x 1 = 3\n3 x 2 = 6\n3 x 3 = 9\n3 x 4 = 12\n3 x 5 = 15\n3 x 6 = 18\n3 x 7 = 21\n3 x 8 = 24\n3 x 9 = 27\n3 x 10 = 30"}]'::jsonb,
    false,
    true,
    50
  ),
  (
    'suma-acumulada-hasta-cero',
    'Suma acumulada hasta cero',
    'Nivel 3 · Ciclos',
    'Lee números reales sucesivamente hasta que el usuario ingrese 0, luego imprime "Suma total:" seguido de la suma.',
    E'Algoritmo SumaHastaCero\n  Definir n, suma Como Real\n  suma <- 0\n  Leer n\n  // Usa Mientras n <> 0 Hacer para acumular y volver a leer\n  Escribir "Suma total:", suma\nFinAlgoritmo',
    'Flexible',
    '[{"name":"Varios valores","input":"4\n6\n5\n0","expected":"Suma total: 15"},{"name":"Termina de inmediato","input":"0","expected":"Suma total: 0"}]'::jsonb,
    false,
    true,
    60
  ),
  (
    'promedio-cinco-notas',
    'Promedio de 5 notas con arreglo',
    'Nivel 4 · Arreglos y Subprocesos',
    'Guarda 5 notas en un arreglo Dimension, calcula la suma y muestra "Promedio:" seguido del promedio final.',
    E'Algoritmo PromedioCincoNotas\n  Definir notas, i, suma Como Real\n  Dimension notas[5]\n  suma <- 0\n  // Recorre de 1 a 5 para leer cada nota en notas[i] y acumular suma\n  Escribir "Promedio:", suma / 5\nFinAlgoritmo',
    'Flexible',
    '[{"name":"Notas iguales","input":"10\n10\n10\n10\n10","expected":"Promedio: 10"},{"name":"Notas variadas","input":"2\n4\n6\n8\n10","expected":"Promedio: 6"}]'::jsonb,
    false,
    true,
    70
  ),
  (
    'funcion-area-rectangulo',
    'Área de rectángulo con SubProceso',
    'Nivel 4 · Arreglos y Subprocesos',
    'Define un SubProceso o Función CalcularArea(b, h) que retorne b * h, y muestra "Area:" seguido del resultado.',
    E'SubProceso res <- CalcularArea(b, h)\n  Definir res Como Real\n  // Reemplaza por el cálculo del área del rectángulo\n  res <- 0\nFinSubProceso\n\nAlgoritmo AreaRectangulo\n  Definir base, altura, area Como Real\n  Leer base\n  Leer altura\n  area <- CalcularArea(base, altura)\n  Escribir "Area:", area\nFinAlgoritmo',
    'Secundaria / UTU',
    '[{"name":"Rectángulo 5x4","input":"5\n4","expected":"Area: 20"},{"name":"Rectángulo decimal","input":"2.5\n4","expected":"Area: 10"}]'::jsonb,
    false,
    true,
    80
  )
on conflict (slug) do nothing;
