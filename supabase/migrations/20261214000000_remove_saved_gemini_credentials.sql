-- Run with a privileged migration role. Fail if RLS would hide rows.
do $scrub_gemini$
begin
  perform set_config('row_security', 'off', true);

  update orbit_runtime.workspaces
  set metadata = (metadata #- '{_credentials,GEMINI_API_KEY}') || jsonb_build_object('revision', revision + 1),
      revision = revision + 1,
      updated_at = now()
  where jsonb_typeof(metadata -> '_credentials') = 'object'
    and (metadata -> '_credentials') ? 'GEMINI_API_KEY';

  -- This retired cache included a persistent fingerprint of the old key.
  delete from orbit_runtime.runtime_values where name = 'speech-model';
end;
$scrub_gemini$;
