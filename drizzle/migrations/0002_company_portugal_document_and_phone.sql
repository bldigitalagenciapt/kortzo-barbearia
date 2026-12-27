ALTER TABLE public.company ADD COLUMN nif text;
CREATE FUNCTION public.canonical_company_phone(_company_id uuid, _phone text) RETURNS text LANGUAGE sql STABLE SET search_path = public AS $$
 SELECT CASE WHEN c.currency = 'EUR' THEN CASE WHEN d ~ '^[29][0-9]{8}$' THEN '351'||d WHEN d ~ '^351[29][0-9]{8}$' THEN d ELSE NULL END ELSE public.canonical_br_phone(d) END
 FROM public.company c CROSS JOIN (SELECT regexp_replace(COALESCE(_phone,''), '\D','','g') d) x WHERE c.id=_company_id;
$$;
DO $repair$
DECLARE f record; definition text;
BEGIN
 FOR f IN SELECT p.oid, p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('upsert_customer_public_v2','create_internal_appointment','get_whatsapp_future_appointments','reschedule_whatsapp_appointment') LOOP
 definition := pg_get_functiondef(f.oid);
 IF f.proname='upsert_customer_public_v2' THEN
 definition := replace(definition, '_phone_digits := regexp_replace(COALESCE(_phone, ''''), ''\D'', '''', ''g'');', '_phone_digits := public.canonical_company_phone(_company_id, _phone);');
 definition := replace(definition, 'IF length(_phone_digits) NOT IN (10, 11) THEN', 'IF _phone_digits IS NULL THEN');
 definition := replace(definition, 'regexp_replace(phone, ''\D'', '''', ''g'') IN (_phone_digits, ''55'' || _phone_digits)', 'public.canonical_company_phone(_company_id, phone) = public.canonical_company_phone(_company_id, _phone)');
 definition := replace(definition, 'Informe um telefone com DDD válido', 'Informe um telefone válido para o país da barbearia');
 ELSIF f.proname='create_internal_appointment' THEN
 definition := replace(definition, 'length(regexp_replace(COALESCE(_customer_phone, ''''), ''\D'', '''', ''g'')) < 10', 'public.canonical_company_phone(_company_id, _customer_phone) IS NULL');
 ELSE
 definition := replace(definition, 'public.canonical_br_phone(', 'public.canonical_company_phone(_company_id, ');
 definition := replace(definition, 'length(regexp_replace(COALESCE(_phone, ''''), ''\D'', '''', ''g'')) >= 10', 'public.canonical_company_phone(_company_id, _phone) IS NOT NULL');
 END IF;
 EXECUTE definition;
 END LOOP;
END $repair$;