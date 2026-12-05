-- Keep the cached setting lookup directly visible to the platform policy checker.
-- Both existing-row and new-row ownership checks remain enforced.
alter policy workspace_owner on orbit_runtime.workspaces
  using (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid)
  with check (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid);
alter policy record_owner on orbit_runtime.records
  using (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid)
  with check (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid);
alter policy replay_deletion_owner on orbit_runtime.replay_deletions
  using (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid)
  with check (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid);
alter policy deleted_episode_owner on orbit_runtime.deleted_editor_episodes
  using (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid)
  with check (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid);
alter policy runtime_value_owner on orbit_runtime.runtime_values
  using (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid)
  with check (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid);
alter policy event_owner on orbit_runtime.editor_events
  using (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid)
  with check (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid);
alter policy activity_owner on orbit_runtime.editing_activity
  using (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid)
  with check (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid);
alter policy lease_owner on orbit_runtime.sync_leases
  using (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid)
  with check (owner = nullif((select current_setting('orbit.owner_id',true)),'')::uuid);
