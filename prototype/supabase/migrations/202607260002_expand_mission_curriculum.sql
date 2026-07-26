-- Expand SETAPAK from the four-mission MVP to curriculum version 2:
-- 48 missions, 6 learning worlds, and 3 challenge levels.
-- Existing MVP attempts are preserved as curriculum_version = 1.

alter table public.mission_attempts
  drop constraint if exists mission_attempts_mission_id_check;

alter table public.mission_attempts
  add constraint mission_attempts_mission_id_check
  check (mission_id between 0 and 47);

alter table public.mission_attempts
  add column if not exists curriculum_version smallint not null default 1,
  add column if not exists mission_code text,
  add column if not exists world_id smallint,
  add column if not exists mission_level smallint,
  add column if not exists help_count smallint not null default 0,
  add column if not exists reflection_status text;

alter table public.mission_attempts
  drop constraint if exists mission_attempts_child_id_mission_id_key;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'mission_attempts_child_curriculum_mission_key'
      and conrelid = 'public.mission_attempts'::regclass
  ) then
    alter table public.mission_attempts
      add constraint mission_attempts_child_curriculum_mission_key
      unique (child_id, curriculum_version, mission_id);
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'mission_attempts_curriculum_version_check'
      and conrelid = 'public.mission_attempts'::regclass
  ) then
    alter table public.mission_attempts
      add constraint mission_attempts_curriculum_version_check
      check (curriculum_version >= 1);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'mission_attempts_world_id_check'
      and conrelid = 'public.mission_attempts'::regclass
  ) then
    alter table public.mission_attempts
      add constraint mission_attempts_world_id_check
      check (world_id is null or world_id between 0 and 5);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'mission_attempts_level_check'
      and conrelid = 'public.mission_attempts'::regclass
  ) then
    alter table public.mission_attempts
      add constraint mission_attempts_level_check
      check (mission_level is null or mission_level between 1 and 3);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'mission_attempts_help_count_check'
      and conrelid = 'public.mission_attempts'::regclass
  ) then
    alter table public.mission_attempts
      add constraint mission_attempts_help_count_check
      check (help_count between 0 and 9);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'mission_attempts_reflection_status_check'
      and conrelid = 'public.mission_attempts'::regclass
  ) then
    alter table public.mission_attempts
      add constraint mission_attempts_reflection_status_check
      check (
        reflection_status is null
        or reflection_status in (
          'tried_with_help',
          'growing',
          'independent',
          'ready_for_challenge'
        )
      );
  end if;
end
$$;

create index if not exists mission_attempts_curriculum_idx
  on public.mission_attempts(
    parent_id,
    curriculum_version,
    world_id,
    completed_at desc
  );
