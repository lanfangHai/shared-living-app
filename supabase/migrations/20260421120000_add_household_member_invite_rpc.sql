-- Invites: SECURITY DEFINER RPC + bootstrap-only INSERT policy.
-- First member of an empty household becomes owner (self only); later adds are member unless promoted.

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

drop policy if exists "hm_insert" on public.household_members;

create policy "hm_insert"
  on public.household_members for insert
  to authenticated
  with check (user_id = (select auth.uid()) and role = 'owner');
