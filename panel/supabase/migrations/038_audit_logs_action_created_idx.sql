-- Composite index to accelerate frequent admin panel queries filtering audit_logs by action and sorting by created_at DESC
-- Safe, additive, non-destructive migration.
create index if not exists idx_audit_logs_action_created
  on public.audit_logs (action, created_at desc);
