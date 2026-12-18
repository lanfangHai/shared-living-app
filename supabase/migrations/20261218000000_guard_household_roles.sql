-- Create households and add members through the authenticated functions only.
-- The existing functions run with the privileges of the migration owner.
drop policy if exists "hm_insert" on public.household_members;
drop policy if exists "households_insert_authenticated" on public.households;

create unique index if not exists household_single_owner
  on public.household_members (household_id) where role = 'owner';

-- Only the transfer function can promote or demote an owner. Prevent changing
-- a membership's user_id or household_id via a normal role edit.
revoke update on public.household_members from public, authenticated;
grant update (role) on public.household_members to authenticated;

drop policy if exists "hm_update_owner" on public.household_members;
create policy "hm_update_owner"
  on public.household_members for update to authenticated
  using (role <> 'owner' and public.hm_actor_is_owner(household_id))
  with check (role in ('member', 'admin') and public.hm_actor_is_owner(household_id));
