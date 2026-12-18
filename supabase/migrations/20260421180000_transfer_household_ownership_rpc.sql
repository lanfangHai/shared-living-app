-- Transferable ownership: current owner can assign another member as the sole owner (former owner becomes member).

create or replace function public.transfer_household_ownership(p_household_id uuid, p_new_owner_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform set_config('row_security', 'off', true);

  if (select auth.uid()) is null then
    raise exception 'Not authenticated';
  end if;

  if p_new_owner_id = (select auth.uid()) then
    raise exception 'Pick another member to receive ownership';
  end if;

  if not exists (
    select 1
    from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = (select auth.uid())
      and hm.role = 'owner'
  ) then
    raise exception 'Only the household owner can transfer ownership';
  end if;

  if not exists (
    select 1
    from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = p_new_owner_id
  ) then
    raise exception 'New owner must already be a household member';
  end if;

  update public.household_members
  set role = 'member'
  where household_id = p_household_id
    and role = 'owner';

  update public.household_members
  set role = 'owner'
  where household_id = p_household_id
    and user_id = p_new_owner_id;
end;
$$;

revoke all on function public.transfer_household_ownership(uuid, uuid) from public;
grant execute on function public.transfer_household_ownership(uuid, uuid) to authenticated;
