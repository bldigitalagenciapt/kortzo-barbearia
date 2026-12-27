-- Run after the migration inside BEGIN/ROLLBACK. No customer or external message is created permanently.
CREATE OR REPLACE FUNCTION pg_temp.run_preflight() RETURNS text LANGUAGE plpgsql AS $$
DECLARE
 u uuid := gen_random_uuid(); c uuid := gen_random_uuid(); c2 uuid := gen_random_uuid();
 p uuid := gen_random_uuid(); p2 uuid := gen_random_uuid(); s uuid := gen_random_uuid(); s2 uuid := gen_random_uuid();
 a uuid; a2 uuid; product_id uuid := gen_random_uuid(); sale_id uuid := gen_random_uuid(); session_id uuid := gen_random_uuid(); sub_id uuid := gen_random_uuid();
 d date := ((now() AT TIME ZONE 'America/Sao_Paulo')::date+2); t timestamptz; n integer; r public.sale;
BEGIN
 INSERT INTO auth.users(id,email) VALUES(u, 'qa-'||u||'@example.invalid');
 INSERT INTO public.user_roles(user_id,role) VALUES(u,'super_admin');
 PERFORM set_config('request.jwt.claim.sub',u::text,true);
 INSERT INTO public.company(id,name,slug,status_cobranca,created_by,business_hours) VALUES
 (c,'QA rollback','qa-'||c,'ativo',u,'{"dom":{"open":true,"from":"09:00","to":"19:00"},"seg":{"open":true,"from":"09:00","to":"19:00"},"ter":{"open":true,"from":"09:00","to":"19:00"},"qua":{"open":true,"from":"09:00","to":"19:00"},"qui":{"open":true,"from":"09:00","to":"19:00"},"sex":{"open":true,"from":"09:00","to":"19:00"},"sab":{"open":true,"from":"09:00","to":"19:00"}}'),
 (c2,'QA other tenant','qa-'||c2,'ativo',NULL,'{}');
 INSERT INTO public.professional(id,company_id,name,comissao_percentual) VALUES(p,c,'QA barber',25),(p2,c2,'QA other barber',0);
 INSERT INTO public.service(id,company_id,name,price,duration_minutes) VALUES(s,c,'QA cut',50,30),(s2,c2,'QA other cut',50,30);
 INSERT INTO public.professional_service(professional_id,service_id) VALUES(p,s),(p2,s2);
 t := (d+time '16:00') AT TIME ZONE 'America/Sao_Paulo';
 a:=public.create_public_appointment(c,p,s,'QA customer','(55) 99999-1234',NULL,t);
 IF NOT EXISTS(SELECT 1 FROM public.get_whatsapp_future_appointments(c,'5555999991234') WHERE id=a) THEN RAISE EXCEPTION 'FAIL local/country phone lookup'; END IF;
 BEGIN PERFORM public.create_public_appointment(c,p,s,'QA duplicate','(11) 99999-1234',NULL,t); RAISE EXCEPTION 'FAIL conflict not rejected' USING ERRCODE='XX000'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 BEGIN PERFORM public.create_public_appointment(c,p2,s,'QA invalid','(11) 99999-1234',NULL,t); RAISE EXCEPTION 'FAIL cross company pro' USING ERRCODE='XX000'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 BEGIN PERFORM public.reschedule_whatsapp_appointment(c,a,'5511999997777',t+interval '1 hour'); RAISE EXCEPTION 'FAIL unauthorized phone' USING ERRCODE='XX000'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 PERFORM public.reschedule_whatsapp_appointment(c,a,'5555999991234',t+interval '1 hour');
 IF (SELECT scheduled_at FROM public.appointment WHERE id=a) <> t+interval '1 hour' THEN RAISE EXCEPTION 'FAIL reschedule'; END IF;
 INSERT INTO public.schedule_block(company_id,professional_id,starts_at,ends_at) VALUES(c,p,t+interval '2 hours',t+interval '3 hours');
 IF NOT EXISTS(SELECT 1 FROM public.get_busy_slots(c,p,d) WHERE starts_at=t+interval '2 hours') THEN RAISE EXCEPTION 'FAIL block missing from public availability'; END IF;
 BEGIN PERFORM public.create_public_appointment(c,p,s,'QA blocked','11999998888',NULL,t+interval '2 hours'); RAISE EXCEPTION 'FAIL block not enforced' USING ERRCODE='XX000'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 a2:=public.create_internal_appointment(c,NULL,p,s,'QA internal','11999996666',NULL,t-interval '5 hours',NULL);
 IF a2 IS NULL THEN RAISE EXCEPTION 'FAIL internal appointment'; END IF;
 INSERT INTO public.product(id,company_id,nome,preco_cents,estoque) VALUES(product_id,c,'QA product',1000,3);
 PERFORM public.adjust_product_stock(product_id,2,'entrada','QA stock');
 IF (SELECT estoque FROM public.product WHERE id=product_id)<>5 THEN RAISE EXCEPTION 'FAIL stock entry'; END IF;
 SELECT count(*) INTO n FROM public.inventory_movement WHERE company_id=c;
 PERFORM public.adjust_product_stock(product_id,5,'ajuste','QA no op');
 IF (SELECT count(*) FROM public.inventory_movement WHERE company_id=c)<>n THEN RAISE EXCEPTION 'FAIL no-op stock'; END IF;
 INSERT INTO public.cash_session(id,company_id,opening_amount) VALUES(session_id,c,100);
 INSERT INTO public.sale(id,company_id) VALUES(sale_id,c);
 INSERT INTO public.sale_item(sale_id,company_id,tipo,ref_id,descricao,preco_cents,quantidade,professional_id) VALUES
 (sale_id,c,'produto',product_id,'QA item',1000,2,NULL), (sale_id,c,'servico',s,'QA service',5000,1,p);
 r:=public.close_sale(sale_id,'dinheiro',500);
 IF r.total_cents<>6500 OR r.status<>'fechada' THEN RAISE EXCEPTION 'FAIL sale total'; END IF;
 IF (SELECT estoque FROM public.product WHERE id=product_id)<>3 THEN RAISE EXCEPTION 'FAIL sale stock'; END IF;
 IF (SELECT amount FROM public.cash_movement WHERE cash_session_id=session_id)<>65 THEN RAISE EXCEPTION 'FAIL cash movement'; END IF;
 IF (SELECT sum(comissao_cents) FROM public.sale_item si WHERE si.sale_id=r.id)<>1250 THEN RAISE EXCEPTION 'FAIL commission'; END IF;
 PERFORM public.close_sale(sale_id,'dinheiro',500);
 IF (SELECT count(*) FROM public.cash_movement WHERE cash_session_id=session_id)<>1 THEN RAISE EXCEPTION 'FAIL close not idempotent'; END IF;
 INSERT INTO public.subscription(id,company_id,status) VALUES(sub_id,c,'active');
 PERFORM public.set_company_billing_status(c,'suspenso');
 IF (SELECT status FROM public.subscription WHERE id=sub_id)<>'paused' THEN RAISE EXCEPTION 'FAIL subscription suspend'; END IF;
 PERFORM public.mark_subscription_paid(sub_id);
 IF (SELECT status_cobranca FROM public.company WHERE id=c)<>'ativo' THEN RAISE EXCEPTION 'FAIL subscription restore'; END IF;
 IF (SELECT count(*) FROM public.admin_audit_log WHERE entity_id=c)<>2 THEN RAISE EXCEPTION 'FAIL billing audit'; END IF;
 BEGIN PERFORM public.set_superadmin_access(ARRAY['nobody@example.invalid']); RAISE EXCEPTION 'FAIL self lockout' USING ERRCODE='XX000'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 PERFORM public.set_superadmin_access(ARRAY['qa-'||u||'@example.invalid']);
 IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'FAIL access self preservation'; END IF;
 PERFORM set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 BEGIN PERFORM public.set_company_billing_status(c,'cancelado'); RAISE EXCEPTION 'FAIL tenant admin permissions' USING ERRCODE='XX000'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 BEGIN PERFORM public.adjust_product_stock(product_id,1,'saida','unauthorized'); RAISE EXCEPTION 'FAIL stock permission' USING ERRCODE='XX000'; EXCEPTION WHEN SQLSTATE 'P0001' THEN NULL; END;
 IF has_function_privilege('anon','public.reschedule_whatsapp_appointment(uuid,uuid,text,timestamptz)','EXECUTE') OR has_function_privilege('authenticated','public.get_whatsapp_future_appointments(uuid,text)','EXECUTE') THEN RAISE EXCEPTION 'FAIL WhatsApp RPC permissions'; END IF;
 IF has_table_privilege('authenticated','public.inventory_movement','UPDATE') OR has_table_privilege('authenticated','public.admin_audit_log','INSERT') THEN RAISE EXCEPTION 'FAIL audit write access'; END IF;
PERFORM set_config('qa.company_id', c::text, true);
 PERFORM set_config('role','authenticated',true);
 IF EXISTS (SELECT 1 FROM public.cash_session WHERE company_id=c) OR EXISTS (SELECT 1 FROM public.admin_audit_log WHERE entity_id=c) THEN RAISE EXCEPTION 'FAIL cross-tenant RLS'; END IF;
 PERFORM set_config('role','none',true);
 RETURN 'PASS';
EXCEPTION WHEN OTHERS THEN RETURN SQLSTATE || ': ' || SQLERRM;
END;
$$;
SELECT pg_temp.run_preflight() AS status, 'Coverage: booking, conflict, phone, reschedule, blocks, internal, stock, cash, commission, idempotency, billing, audit, access guards' AS result;
