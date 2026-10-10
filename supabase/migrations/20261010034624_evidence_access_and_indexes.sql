-- Preserve Supabase's automatic RLS event trigger while removing unnecessary API grants.
begin;
revoke execute on function public.rls_auto_enable() from public,anon,authenticated;
-- Foreign-key indexes support catalogue maintenance and owned evidence deletion.
create index learning_episodes_catalog_fk on public.learning_episodes(problem_id);
create index problem_notes_catalog_fk on public.problem_notes(problem_id);
create index submissions_catalog_fk on public.submissions(problem_id);
create index submissions_episode_fk on public.submissions(user_id,episode_id,problem_id);
create index learning_findings_catalog_fk on public.learning_findings(problem_id);
create index finding_evidence_finding_fk on public.finding_submission_evidence(user_id,finding_id,problem_id);
create index finding_evidence_submission_fk on public.finding_submission_evidence(user_id,submission_id,problem_id);
commit;
