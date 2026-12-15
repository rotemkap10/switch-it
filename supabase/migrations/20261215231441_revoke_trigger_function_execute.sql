-- Trigger functions are never called directly. They were still executable by
-- anon and authenticated (the default grant to PUBLIC), which the Supabase
-- security advisor flags. Postgres checks EXECUTE only when a trigger is
-- created, not when it fires, so revoking it changes nothing for the app.

revoke execute on function public.delete_claim_live_location_on_terminal() from public, anon, authenticated;
revoke execute on function public.dispatch_handoff_push_event() from public, anon, authenticated;
revoke execute on function public.enqueue_push_on_claim_change() from public, anon, authenticated;
revoke execute on function public.enqueue_push_on_spot_change() from public, anon, authenticated;

-- Created by the Supabase dashboard ("enable RLS automatically"), not by our
-- migrations, so it may be missing in other environments.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end
$$;
