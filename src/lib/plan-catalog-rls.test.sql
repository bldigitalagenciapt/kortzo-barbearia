-- Read-only regression check: run against Lovable Cloud after policy changes.
-- Division by zero fails the check if regular accounts can read inactive plans
-- or if SuperAdmin no longer has the management policy.
WITH rules AS (
  SELECT policyname, roles, cmd, qual, with_check
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'plan'
), checks AS (
  SELECT
    EXISTS (
      SELECT 1 FROM rules
      WHERE policyname = 'plan_select_auth'
        AND roles = ARRAY['authenticated']::name[]
        AND cmd = 'SELECT' AND qual = '(ativo = true)'
    ) AND NOT EXISTS (
      SELECT 1 FROM rules
      WHERE roles && ARRAY['authenticated', 'public']::name[]
        AND cmd IN ('SELECT', 'ALL')
        AND qual NOT IN ('(ativo = true)', 'is_super_admin()')
    ) AS regular_accounts_only_active,
    EXISTS (
      SELECT 1 FROM rules
      WHERE policyname = 'plan_write_admin' AND cmd = 'ALL'
        AND qual = 'is_super_admin()' AND with_check = 'is_super_admin()'
    ) AS superadmin_keeps_management,
    EXISTS (
      SELECT 1 FROM rules
      WHERE policyname = 'plan_select_anon' AND cmd = 'SELECT'
        AND roles = ARRAY['anon']::name[] AND qual = '(ativo = true)'
    ) AS public_catalog_only_active
)
SELECT
  1 / CASE WHEN regular_accounts_only_active THEN 1 ELSE 0 END AS regular_accounts_pass,
  1 / CASE WHEN superadmin_keeps_management THEN 1 ELSE 0 END AS superadmin_pass,
  1 / CASE WHEN public_catalog_only_active THEN 1 ELSE 0 END AS public_catalog_pass
FROM checks;