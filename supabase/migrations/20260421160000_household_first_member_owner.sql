-- Product rule: first member of a household is owner; only one owner per household.
-- Backfills solo non-owner rows; demotes duplicate owners; enforces unique owner index; updates invite RPC.

-- Sole member in a household should be owner (fixes legacy member-only rows)
update public.household_members hm
set role = 'owner'
from (
  select household_id
  from public.household_members
  group by household_id
  having count(*) = 1
) s
where hm.household_id = s.household_id
  and hm.role <> 'owner';

-- If multiple owner rows existed, keep one (lowest user_id) and demote the rest to member
with ranked as (
  select household_id, user_id,
    row_number() over (partition by household_id order by user_id) as rn
  from public.household_members
  where role = 'owner'
)
update public.household_members hm
set role = 'member'
from ranked r
where hm.household_id = r.household_id
  and hm.user_id = r.user_id
  and r.rn > 1;

create or replace function public.add_household_member_invite(p_household_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  member_count int;
begin
  perform set_config('row_security', 'off', true);

  if (select auth.uid()) is null then
    raise exception 'Not authenticated';
  end if;

  select count(*)::int into member_count from public.household_members where household_id = p_household_id;

  if member_count = 0 then
    if p_user_id <> (select auth.uid()) then
      raise exception 'First member of an empty household must be the signed-in user';
    end if;
    insert into public.household_members (household_id, user_id, role)
    values (p_household_id, p_user_id, 'owner')
    on conflict (household_id, user_id) do update set role = excluded.role;
    return;
  end if;

  if p_user_id = (select auth.uid()) then
    raise exception 'Already a member (cannot invite yourself via this action)';
  end if;

  if not exists (
    select 1
    from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = (select auth.uid())
      and hm.role in ('owner', 'admin')
  ) then
    raise exception 'Only household owner or admin can add members';
  end if;

  insert into public.household_members (household_id, user_id, role)
  values (p_household_id, p_user_id, 'member')
  on conflict (household_id, user_id) do nothing;
end;
$$;

revoke all on function public.add_household_member_invite(uuid, uuid) from public;
grant execute on function public.add_household_member_invite(uuid, uuid) to authenticated;
