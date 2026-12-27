ALTER TABLE public.company ADD COLUMN currency text NOT NULL DEFAULT 'BRL' CONSTRAINT company_currency_supported CHECK (currency IN ('BRL', 'EUR'));

CREATE FUNCTION public.guard_company_currency_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.currency IS DISTINCT FROM OLD.currency THEN
    IF auth.role() = 'service_role' THEN RETURN NEW; END IF;
    IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para alterar a moeda.' USING ERRCODE = '42501'; END IF;
    IF NOT (public.is_super_admin() OR OLD.created_by = auth.uid() OR EXISTS (
      SELECT 1 FROM public.company_user cu WHERE cu.company_id = OLD.id AND cu.user_id = auth.uid() AND cu.ativo = true AND cu.role::text IN ('owner', 'admin')
    )) THEN
      RAISE EXCEPTION 'Somente o dono ou administrador da barbearia pode alterar a moeda.' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_company_currency_change() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_company_currency_change BEFORE UPDATE OF currency ON public.company FOR EACH ROW EXECUTE FUNCTION public.guard_company_currency_change();
COMMENT ON COLUMN public.company.currency IS 'Operational currency BRL or EUR; no exchange-rate conversion; independent of KORTZO subscription billing.';