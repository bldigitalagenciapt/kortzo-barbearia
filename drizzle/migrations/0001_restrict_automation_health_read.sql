CREATE OR REPLACE FUNCTION public.has_any_company_access()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.company_user cu
      WHERE cu.user_id = auth.uid() AND cu.ativo = true
    )
    OR EXISTS (
      SELECT 1 FROM public.company c WHERE c.created_by = auth.uid()
    );
$$;

REVOKE EXECUTE ON FUNCTION public.has_any_company_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_any_company_access() TO authenticated, service_role;

DROP POLICY IF EXISTS "automation_health_read" ON public.automation_health;

CREATE POLICY "automation_health_read"
ON public.automation_health
FOR SELECT
TO authenticated
USING ((select public.has_any_company_access()));