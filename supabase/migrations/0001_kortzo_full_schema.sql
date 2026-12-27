-- ============================================================================
-- KORTZO — Schema completo para Supabase (extraido do backup original Lovable)
-- Contem: 12 tipos, 41 tabelas, 51 funcoes, 54 constraints, 39 indices,
--         71 FKs, 42 triggers, 41 RLS, 66 policies public + 4 policies storage.
-- Sem dados privados/usuarios antigos — pronto para projeto Supabase novo.
-- ============================================================================

SET statement_timeout = 0;
SET lock_timeout = 0;
SET check_function_bodies = false;
SET standard_conforming_strings = on;

-- Extensions necessarias
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "pg_net" WITH SCHEMA "extensions";

-- [public] TYPE: app_role
CREATE TYPE public.app_role AS ENUM (
    'super_admin'
);

-- [public] TYPE: appointment_source
CREATE TYPE public.appointment_source AS ENUM (
    'interno',
    'online',
    'demo'
);

-- [public] TYPE: appointment_status
CREATE TYPE public.appointment_status AS ENUM (
    'agendado',
    'confirmado',
    'em_andamento',
    'concluido',
    'cancelado',
    'nao_compareceu'
);

-- [public] TYPE: ciclo_type
CREATE TYPE public.ciclo_type AS ENUM (
    'mensal',
    'anual'
);

-- [public] TYPE: commission_type
CREATE TYPE public.commission_type AS ENUM (
    'percent',
    'fixed'
);

-- [public] TYPE: customer_status
CREATE TYPE public.customer_status AS ENUM (
    'active',
    'inactive',
    'vip'
);

-- [public] TYPE: financial_status
CREATE TYPE public.financial_status AS ENUM (
    'confirmado',
    'pendente',
    'cancelado'
);

-- [public] TYPE: financial_type
CREATE TYPE public.financial_type AS ENUM (
    'entrada',
    'saida'
);

-- [public] TYPE: invoice_status
CREATE TYPE public.invoice_status AS ENUM (
    'pago',
    'pendente',
    'vencido',
    'cancelado'
);

-- [public] TYPE: plano_type
CREATE TYPE public.plano_type AS ENUM (
    'starter',
    'pro',
    'premium'
);

-- [public] TYPE: status_cobranca
CREATE TYPE public.status_cobranca AS ENUM (
    'trial',
    'ativo',
    'inadimplente',
    'suspenso',
    'cancelado'
);

-- [public] TYPE: tenant_role
CREATE TYPE public.tenant_role AS ENUM (
    'owner',
    'admin',
    'recepcao',
    'barbeiro',
    'financeiro'
);

-- [public] TABLE: product
CREATE TABLE public.product (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    nome text NOT NULL,
    preco_cents integer DEFAULT 0 NOT NULL,
    custo_cents integer DEFAULT 0 NOT NULL,
    estoque integer,
    ativo boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    sku text,
    estoque_minimo integer DEFAULT 0 NOT NULL,
    CONSTRAINT product_custo_cents_check CHECK ((custo_cents >= 0)),
    CONSTRAINT product_estoque_minimo_check CHECK ((estoque_minimo >= 0)),
    CONSTRAINT product_preco_cents_check CHECK ((preco_cents >= 0))
);

-- [public] TABLE: appointment_reminder_job
CREATE TABLE public.appointment_reminder_job (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    appointment_id uuid NOT NULL,
    scheduled_at timestamp with time zone NOT NULL,
    event_key text NOT NULL,
    due_at timestamp with time zone NOT NULL,
    status text DEFAULT 'queued'::text NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    last_error text,
    log_id uuid,
    claimed_at timestamp with time zone,
    finished_at timestamp with time zone,
    next_attempt_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT appointment_reminder_job_event_key_check CHECK ((event_key = ANY (ARRAY['reminder_24h'::text, 'reminder_2h'::text]))),
    CONSTRAINT appointment_reminder_job_status_check CHECK ((status = ANY (ARRAY['queued'::text, 'processing'::text, 'sent'::text, 'failed'::text, 'uncertain'::text, 'skipped'::text])))
);

-- [public] TABLE: sale
CREATE TABLE public.sale (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    appointment_id uuid,
    customer_id uuid,
    professional_id uuid,
    total_cents integer DEFAULT 0 NOT NULL,
    desconto_cents integer DEFAULT 0 NOT NULL,
    forma_pagamento text,
    status text DEFAULT 'aberta'::text NOT NULL,
    observacao text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    closed_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    refunded_at timestamp with time zone,
    refund_reason text,
    refunded_by uuid,
    club_discount_cents integer DEFAULT 0 NOT NULL,
    loyalty_credited integer,
    CONSTRAINT sale_desconto_cents_check CHECK ((desconto_cents >= 0)),
    CONSTRAINT sale_status_check CHECK ((status = ANY (ARRAY['aberta'::text, 'fechada'::text, 'cancelada'::text]))),
    CONSTRAINT sale_total_cents_check CHECK ((total_cents >= 0))
);

-- [public] TABLE: admin_audit_log
CREATE TABLE public.admin_audit_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_id uuid DEFAULT auth.uid(),
    action text NOT NULL,
    entity_id uuid,
    details jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- [public] TABLE: app_config
CREATE TABLE public.app_config (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    app_name text DEFAULT 'BarbeiroPro AI'::text NOT NULL,
    super_admin_emails text[] DEFAULT ARRAY[]::text[] NOT NULL,
    system_settings jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- [public] TABLE: appointment
CREATE TABLE public.appointment (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    customer_id uuid,
    professional_id uuid NOT NULL,
    service_id uuid NOT NULL,
    customer_name text,
    customer_phone text,
    service_name text,
    professional_name text,
    scheduled_at timestamp with time zone NOT NULL,
    status public.appointment_status DEFAULT 'agendado'::public.appointment_status NOT NULL,
    source public.appointment_source DEFAULT 'interno'::public.appointment_source NOT NULL,
    price numeric(10,2),
    notes text,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    confirm_token text DEFAULT replace((gen_random_uuid())::text, '-'::text, ''::text) NOT NULL,
    confirmed_at timestamp with time zone,
    whatsapp_created_sent_at timestamp with time zone,
    service_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    service_snapshot jsonb DEFAULT '[]'::jsonb NOT NULL,
    duration_minutes integer,
    series_id uuid
);

-- [public] TABLE: automation_health
CREATE TABLE public.automation_health (
    id text NOT NULL,
    last_tick_at timestamp with time zone,
    last_worker_at timestamp with time zone
);

-- [public] TABLE: billing_event_log
CREATE TABLE public.billing_event_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    provider text NOT NULL,
    event_type text,
    external_id text,
    buyer_email text,
    matched_company_id uuid,
    processed boolean DEFAULT false,
    error text,
    payload jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- [public] TABLE: cash_movement
CREATE TABLE public.cash_movement (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    cash_session_id uuid NOT NULL,
    financial_entry_id uuid,
    movement_type text NOT NULL,
    payment_method text,
    amount numeric(12,2) NOT NULL,
    description text,
    created_by uuid DEFAULT auth.uid(),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT cash_movement_amount_check CHECK ((amount >= (0)::numeric)),
    CONSTRAINT cash_movement_movement_type_check CHECK ((movement_type = ANY (ARRAY['entrada'::text, 'saida'::text, 'sangria'::text, 'suprimento'::text])))
);

-- [public] TABLE: cash_session
CREATE TABLE public.cash_session (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    opened_by uuid DEFAULT auth.uid(),
    closed_by uuid,
    opening_amount numeric(12,2) DEFAULT 0 NOT NULL,
    closing_amount numeric(12,2),
    expected_amount numeric(12,2),
    difference_amount numeric(12,2),
    status text DEFAULT 'open'::text NOT NULL,
    notes text,
    opened_at timestamp with time zone DEFAULT now() NOT NULL,
    closed_at timestamp with time zone,
    CONSTRAINT cash_session_status_check CHECK ((status = ANY (ARRAY['open'::text, 'closed'::text])))
);

-- [public] TABLE: club_member
CREATE TABLE public.club_member (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    customer_id uuid NOT NULL,
    club_plan_id uuid NOT NULL,
    status text DEFAULT 'ativo'::text NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    current_period_end timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT club_member_status_check CHECK ((status = ANY (ARRAY['ativo'::text, 'cancelado'::text])))
);

-- [public] TABLE: club_period
CREATE TABLE public.club_period (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    member_id uuid NOT NULL,
    customer_id uuid NOT NULL,
    starts_at timestamp with time zone NOT NULL,
    ends_at timestamp with time zone NOT NULL,
    quota integer NOT NULL,
    eligible_service_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    paid_cents integer NOT NULL,
    payment_method text NOT NULL,
    request_id uuid NOT NULL,
    created_by uuid DEFAULT auth.uid(),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT club_period_check CHECK ((ends_at > starts_at)),
    CONSTRAINT club_period_paid_cents_check CHECK ((paid_cents >= 0)),
    CONSTRAINT club_period_quota_check CHECK ((quota > 0))
);

-- [public] TABLE: club_plan
CREATE TABLE public.club_plan (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    nome text NOT NULL,
    preco_cents integer DEFAULT 0 NOT NULL,
    beneficios jsonb DEFAULT '[]'::jsonb NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    checkout_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    service_quota integer DEFAULT 4 NOT NULL,
    eligible_service_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    CONSTRAINT club_plan_preco_cents_check CHECK ((preco_cents >= 0)),
    CONSTRAINT club_plan_service_quota_check CHECK (((service_quota >= 1) AND (service_quota <= 100)))
);

-- [public] TABLE: club_usage
CREATE TABLE public.club_usage (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    period_id uuid NOT NULL,
    sale_id uuid NOT NULL,
    sale_item_id uuid NOT NULL,
    quantity integer NOT NULL,
    kind text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT club_usage_kind_check CHECK ((kind = ANY (ARRAY['use'::text, 'reversal'::text]))),
    CONSTRAINT club_usage_quantity_check CHECK ((quantity <> 0))
);

-- [public] TABLE: commission_adjustment
CREATE TABLE public.commission_adjustment (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    sale_id uuid NOT NULL,
    professional_id uuid NOT NULL,
    amount_cents integer NOT NULL,
    reason text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- [public] TABLE: commission_payment
CREATE TABLE public.commission_payment (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    professional_id uuid NOT NULL,
    period_start date NOT NULL,
    period_end date NOT NULL,
    amount_cents integer NOT NULL,
    status text DEFAULT 'paid'::text NOT NULL,
    payment_method text,
    notes text,
    paid_at timestamp with time zone,
    created_by uuid DEFAULT auth.uid(),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT commission_payment_amount_cents_check CHECK ((amount_cents >= 0)),
    CONSTRAINT commission_payment_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'paid'::text, 'cancelled'::text])))
);

-- [public] TABLE: company
CREATE TABLE public.company (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    nome_fantasia text,
    razao_social text,
    cnpj text,
    email_contato text,
    telefone_comercial text,
    whatsapp text,
    logo_url text,
    slug text,
    endereco jsonb DEFAULT '{}'::jsonb,
    business_hours jsonb DEFAULT '{}'::jsonb,
    primary_color text DEFAULT '#1B3A4B'::text,
    plano public.plano_type DEFAULT 'starter'::public.plano_type NOT NULL,
    status_cobranca public.status_cobranca DEFAULT 'trial'::public.status_cobranca NOT NULL,
    ciclo public.ciclo_type DEFAULT 'mensal'::public.ciclo_type NOT NULL,
    valor_mensal numeric(10,2) DEFAULT 39 NOT NULL,
    trial_ate date DEFAULT ((CURRENT_DATE + '14 days'::interval))::date,
    proximo_vencimento date,
    ultimo_acesso_at timestamp with time zone,
    onboarding_concluido boolean DEFAULT false NOT NULL,
    onboarding_step smallint DEFAULT 0 NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    selected_plan_slug text,
    fidelidade_ativa boolean DEFAULT false NOT NULL,
    fidelidade_meta integer DEFAULT 10 NOT NULL,
    fidelidade_premio text,
    cpf_responsavel text,
    automatic_reminders boolean DEFAULT false NOT NULL,
    currency text DEFAULT 'BRL'::text NOT NULL,
    nif text,
    CONSTRAINT company_currency_supported CHECK ((currency = ANY (ARRAY['BRL'::text, 'EUR'::text]))),
    CONSTRAINT company_fidelidade_meta_check CHECK ((fidelidade_meta > 0))
);

-- [public] TABLE: company_user
CREATE TABLE public.company_user (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    user_id uuid,
    email text NOT NULL,
    nome text,
    role public.tenant_role DEFAULT 'recepcao'::public.tenant_role NOT NULL,
    ativo boolean DEFAULT true NOT NULL,
    forcar_troca_senha boolean DEFAULT false NOT NULL,
    ultimo_login timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    convite_token text,
    convite_aceito boolean DEFAULT false NOT NULL
);

-- [public] TABLE: customer
CREATE TABLE public.customer (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    name text NOT NULL,
    phone text NOT NULL,
    email text,
    notes text,
    tags text[] DEFAULT '{}'::text[],
    status public.customer_status DEFAULT 'active'::public.customer_status NOT NULL,
    total_appointments integer DEFAULT 0 NOT NULL,
    last_appointment_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    fidelidade_contador integer DEFAULT 0 NOT NULL,
    whatsapp_opt_in boolean DEFAULT false NOT NULL,
    whatsapp_opt_in_at timestamp with time zone,
    CONSTRAINT customer_fidelidade_contador_check CHECK ((fidelidade_contador >= 0))
);

-- [public] TABLE: financial_entry
CREATE TABLE public.financial_entry (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    type public.financial_type NOT NULL,
    category text,
    description text,
    amount numeric(10,2) NOT NULL,
    date date NOT NULL,
    status public.financial_status DEFAULT 'confirmado'::public.financial_status NOT NULL,
    reference_appointment_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- [public] TABLE: integration_secret
CREATE TABLE public.integration_secret (
    key text NOT NULL,
    secret_value text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- [public] TABLE: inventory_movement
CREATE TABLE public.inventory_movement (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    product_id uuid NOT NULL,
    movement_type text NOT NULL,
    quantity integer NOT NULL,
    stock_before integer,
    stock_after integer,
    reason text NOT NULL,
    reference_type text,
    reference_id uuid,
    created_by uuid DEFAULT auth.uid(),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT inventory_movement_movement_type_check CHECK ((movement_type = ANY (ARRAY['entrada'::text, 'saida'::text, 'ajuste'::text]))),
    CONSTRAINT inventory_movement_quantity_check CHECK ((quantity > 0))
);

-- [public] TABLE: invoice_simulated
CREATE TABLE public.invoice_simulated (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    reference_month date NOT NULL,
    amount numeric(10,2) NOT NULL,
    status public.invoice_status DEFAULT 'pendente'::public.invoice_status NOT NULL,
    due_date date NOT NULL,
    paid_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- [public] TABLE: plan
CREATE TABLE public.plan (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    nome text NOT NULL,
    descricao text,
    preco_cents integer DEFAULT 0 NOT NULL,
    moeda text DEFAULT 'BRL'::text NOT NULL,
    intervalo text DEFAULT 'month'::text NOT NULL,
    trial_days integer DEFAULT 14 NOT NULL,
    limite_profissionais integer DEFAULT 3 NOT NULL,
    limite_usuarios integer DEFAULT 3 NOT NULL,
    limite_clientes integer DEFAULT 1000 NOT NULL,
    limite_agendamentos_mes integer DEFAULT 1000 NOT NULL,
    features jsonb DEFAULT '[]'::jsonb NOT NULL,
    destaque boolean DEFAULT false,
    ativo boolean DEFAULT true,
    ordem integer DEFAULT 0,
    checkout_url text,
    provider_price_ids jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- [public] TABLE: professional
CREATE TABLE public.professional (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    name text NOT NULL,
    specialty text,
    photo_url text,
    commission_type text,
    commission_value numeric(10,2),
    work_schedule jsonb DEFAULT '{}'::jsonb,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    comissao_percentual numeric DEFAULT 0 NOT NULL,
    CONSTRAINT professional_comissao_percentual_check CHECK (((comissao_percentual >= (0)::numeric) AND (comissao_percentual <= (100)::numeric)))
);

-- [public] TABLE: professional_service
CREATE TABLE public.professional_service (
    professional_id uuid NOT NULL,
    service_id uuid NOT NULL,
    commission_type text,
    commission_value numeric,
    comissao_percentual numeric,
    CONSTRAINT professional_service_comissao_percentual_check CHECK (((comissao_percentual IS NULL) OR ((comissao_percentual >= (0)::numeric) AND (comissao_percentual <= (100)::numeric))))
);

-- [public] TABLE: sale_item
CREATE TABLE public.sale_item (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    sale_id uuid NOT NULL,
    company_id uuid NOT NULL,
    tipo text NOT NULL,
    ref_id uuid,
    descricao text NOT NULL,
    preco_cents integer DEFAULT 0 NOT NULL,
    quantidade integer DEFAULT 1 NOT NULL,
    professional_id uuid,
    comissao_percentual numeric DEFAULT 0 NOT NULL,
    comissao_cents integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    club_period_id uuid,
    CONSTRAINT sale_item_comissao_cents_check CHECK ((comissao_cents >= 0)),
    CONSTRAINT sale_item_comissao_percentual_check CHECK (((comissao_percentual >= (0)::numeric) AND (comissao_percentual <= (100)::numeric))),
    CONSTRAINT sale_item_preco_cents_check CHECK ((preco_cents >= 0)),
    CONSTRAINT sale_item_quantidade_check CHECK ((quantidade > 0)),
    CONSTRAINT sale_item_tipo_check CHECK ((tipo = ANY (ARRAY['servico'::text, 'produto'::text])))
);

-- [public] TABLE: sale_payment
CREATE TABLE public.sale_payment (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    sale_id uuid NOT NULL,
    method text NOT NULL,
    amount_cents integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT sale_payment_amount_cents_check CHECK ((amount_cents > 0)),
    CONSTRAINT sale_payment_method_check CHECK ((method = ANY (ARRAY['dinheiro'::text, 'pix'::text, 'cartao_credito'::text, 'cartao_debito'::text, 'outro'::text])))
);

-- [public] TABLE: schedule_block
CREATE TABLE public.schedule_block (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    professional_id uuid,
    starts_at timestamp with time zone NOT NULL,
    ends_at timestamp with time zone NOT NULL,
    reason text DEFAULT 'Horário bloqueado'::text NOT NULL,
    created_by uuid DEFAULT auth.uid(),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT schedule_block_check CHECK ((ends_at > starts_at))
);

-- [public] TABLE: service
CREATE TABLE public.service (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    category_id uuid,
    name text NOT NULL,
    description text,
    duration_minutes integer DEFAULT 30 NOT NULL,
    price numeric(10,2) DEFAULT 0 NOT NULL,
    active boolean DEFAULT true NOT NULL,
    featured boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- [public] TABLE: service_category
CREATE TABLE public.service_category (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    name text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- [public] TABLE: subscription
CREATE TABLE public.subscription (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    plan_id uuid,
    status text DEFAULT 'trialing'::text NOT NULL,
    provider text DEFAULT 'manual'::text NOT NULL,
    external_subscription_id text,
    external_customer_id text,
    buyer_email text,
    current_period_start timestamp with time zone,
    current_period_end timestamp with time zone,
    trial_ends_at timestamp with time zone,
    cancel_at_period_end boolean DEFAULT false,
    canceled_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- [public] TABLE: trial_identity
CREATE TABLE public.trial_identity (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    company_id uuid,
    email text NOT NULL,
    cpf text NOT NULL,
    phone text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- [public] TABLE: user_roles
CREATE TABLE public.user_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role public.app_role NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- [public] TABLE: waitlist_entry
CREATE TABLE public.waitlist_entry (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    customer_id uuid,
    customer_name text NOT NULL,
    customer_phone text NOT NULL,
    service_id uuid,
    professional_id uuid,
    desired_date date,
    period text,
    notes text,
    status text DEFAULT 'waiting'::text NOT NULL,
    created_by uuid DEFAULT auth.uid(),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT waitlist_entry_period_check CHECK (((period IS NULL) OR (period = ANY (ARRAY['manha'::text, 'tarde'::text, 'noite'::text, 'qualquer'::text])))),
    CONSTRAINT waitlist_entry_status_check CHECK ((status = ANY (ARRAY['waiting'::text, 'contacted'::text, 'scheduled'::text, 'cancelled'::text])))
);

-- [public] TABLE: whatsapp_ai_settings
CREATE TABLE public.whatsapp_ai_settings (
    company_id uuid NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    assistant_name text DEFAULT 'Assistente virtual'::text NOT NULL,
    greeting_message text DEFAULT 'Olá! Sou a assistente virtual da barbearia. Posso mostrar serviços, valores e horários ou fazer seu agendamento.'::text NOT NULL,
    handoff_message text DEFAULT 'Certo! Vou chamar uma pessoa da equipe para continuar seu atendimento por aqui.'::text NOT NULL,
    instructions text DEFAULT 'Seja objetivo, educado e confirme todos os dados antes de criar um agendamento.'::text NOT NULL,
    allow_booking boolean DEFAULT true NOT NULL,
    show_prices boolean DEFAULT true NOT NULL,
    handoff_keywords text[] DEFAULT ARRAY['atendente'::text, 'humano'::text, 'pessoa'::text, 'recepção'::text] NOT NULL,
    timezone text DEFAULT 'America/Sao_Paulo'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- [public] TABLE: whatsapp_campaign
CREATE TABLE public.whatsapp_campaign (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    name text NOT NULL,
    content text NOT NULL,
    audience text DEFAULT 'all'::text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    total_recipients integer DEFAULT 0 NOT NULL,
    sent_count integer DEFAULT 0 NOT NULL,
    failed_count integer DEFAULT 0 NOT NULL,
    created_by uuid,
    sent_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT whatsapp_campaign_audience_check CHECK ((audience = ANY (ARRAY['all'::text, 'active'::text, 'vip'::text, 'inactive'::text]))),
    CONSTRAINT whatsapp_campaign_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'sending'::text, 'sent'::text, 'partial'::text, 'failed'::text, 'cancelled'::text])))
);

-- [public] TABLE: whatsapp_conversation
CREATE TABLE public.whatsapp_conversation (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    instance_id uuid,
    phone text NOT NULL,
    customer_name text,
    status text DEFAULT 'ai'::text NOT NULL,
    context jsonb DEFAULT '{}'::jsonb NOT NULL,
    last_message text,
    last_message_at timestamp with time zone DEFAULT now() NOT NULL,
    unread_count integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT whatsapp_conversation_status_check CHECK ((status = ANY (ARRAY['ai'::text, 'human'::text, 'closed'::text]))),
    CONSTRAINT whatsapp_conversation_unread_count_check CHECK ((unread_count >= 0))
);

-- [public] TABLE: whatsapp_instance
CREATE TABLE public.whatsapp_instance (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    provider text DEFAULT 'evolution'::text NOT NULL,
    instance_name text NOT NULL,
    status text DEFAULT 'disconnected'::text NOT NULL,
    phone text,
    display_name text,
    last_error text,
    last_connected_at timestamp with time zone,
    last_sync_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT whatsapp_instance_provider_check CHECK ((provider = ANY (ARRAY['evolution'::text, 'meta'::text]))),
    CONSTRAINT whatsapp_instance_status_check CHECK ((status = ANY (ARRAY['disconnected'::text, 'connecting'::text, 'connected'::text, 'error'::text])))
);

-- [public] TABLE: whatsapp_message_log
CREATE TABLE public.whatsapp_message_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    instance_id uuid,
    appointment_id uuid,
    customer_id uuid,
    direction text DEFAULT 'outbound'::text NOT NULL,
    event_key text,
    phone text NOT NULL,
    content text,
    status text DEFAULT 'queued'::text NOT NULL,
    external_id text,
    error text,
    sent_at timestamp with time zone,
    delivered_at timestamp with time zone,
    read_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    campaign_id uuid,
    CONSTRAINT whatsapp_message_log_direction_check CHECK ((direction = ANY (ARRAY['outbound'::text, 'inbound'::text]))),
    CONSTRAINT whatsapp_message_log_status_check CHECK ((status = ANY (ARRAY['queued'::text, 'sent'::text, 'delivered'::text, 'read'::text, 'failed'::text, 'received'::text])))
);

-- [public] TABLE: whatsapp_message_template
CREATE TABLE public.whatsapp_message_template (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    company_id uuid NOT NULL,
    event_key text NOT NULL,
    name text NOT NULL,
    content text NOT NULL,
    active boolean DEFAULT true NOT NULL,
    delay_minutes integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT whatsapp_message_template_delay_minutes_check CHECK (((delay_minutes >= 0) AND (delay_minutes <= 10080)))
);

-- [public] FUNCTION: adjust_product_stock(uuid, integer, text, text)
CREATE FUNCTION public.adjust_product_stock(_product_id uuid, _quantity integer, _movement_type text, _reason text) RETURNS public.product
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  _row public.product;
  _new_stock integer;
BEGIN
  IF _movement_type NOT IN ('entrada','saida','ajuste')
     OR _quantity < 0
     OR (_movement_type IN ('entrada','saida') AND _quantity = 0) THEN
    RAISE EXCEPTION 'Movimentação inválida';
  END IF;
  SELECT * INTO _row FROM public.product WHERE id = _product_id FOR UPDATE;
  IF _row.id IS NULL OR NOT public.can_manage_company(
    _row.company_id,
    ARRAY['owner','admin','recepcao','financeiro']
  ) THEN
    RAISE EXCEPTION 'Produto não encontrado';
  END IF;
  _new_stock := CASE
    WHEN _movement_type = 'entrada' THEN COALESCE(_row.estoque, 0) + _quantity
    WHEN _movement_type = 'saida' THEN COALESCE(_row.estoque, 0) - _quantity
    ELSE _quantity
  END;
  IF _new_stock < 0 THEN RAISE EXCEPTION 'Estoque insuficiente'; END IF;
  IF _new_stock IS NOT DISTINCT FROM _row.estoque THEN RETURN _row; END IF;
  UPDATE public.product SET estoque = _new_stock WHERE id = _product_id RETURNING * INTO _row;
  UPDATE public.inventory_movement
    SET movement_type = _movement_type, reason = COALESCE(NULLIF(trim(_reason), ''), 'Ajuste manual')
    WHERE id = (
      SELECT id FROM public.inventory_movement
      WHERE product_id = _product_id AND created_by IS NOT DISTINCT FROM auth.uid()
      ORDER BY created_at DESC LIMIT 1
    );
  RETURN _row;
END;
$$;

-- [public] FUNCTION: audit_company_billing()
CREATE FUNCTION public.audit_company_billing() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
 IF NEW.status_cobranca IS DISTINCT FROM OLD.status_cobranca THEN
  INSERT INTO public.admin_audit_log(action,entity_id,details) VALUES ('billing_status_changed',NEW.id,jsonb_build_object('before',OLD.status_cobranca,'after',NEW.status_cobranca));
 END IF;
 RETURN NEW;
END; $$;

-- [public] FUNCTION: can_manage_company(uuid, text[])
CREATE FUNCTION public.can_manage_company(_company_id uuid, _roles text[]) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.company_user cu
      WHERE cu.company_id = _company_id
        AND cu.user_id = auth.uid()
        AND cu.ativo
        AND cu.role::text = ANY(_roles)
    )
    OR EXISTS (
      SELECT 1 FROM public.company c
      WHERE c.id = _company_id AND c.created_by = auth.uid()
    );
$$;

-- [public] FUNCTION: cancel_appointment_by_token(text)
CREATE FUNCTION public.cancel_appointment_by_token(_token text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE _id uuid; _status appointment_status;
BEGIN
  SELECT id, status INTO _id, _status FROM public.appointment WHERE confirm_token = _token;
  IF _id IS NULL THEN RETURN false; END IF;
  IF _status IN ('cancelado','concluido','nao_compareceu') THEN RETURN false; END IF;
  UPDATE public.appointment SET status='cancelado' WHERE id = _id;
  RETURN true;
END $$;

-- [public] FUNCTION: canonical_br_phone(text)
CREATE FUNCTION public.canonical_br_phone(_phone text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$
  SELECT CASE WHEN length(d) IN (10,11) THEN '55'||d
    WHEN length(d) IN (12,13) AND left(d,2)='55' THEN d ELSE NULL END
  FROM (SELECT regexp_replace(COALESCE(_phone,''), '\D','','g') d) x;
$$;

-- [public] FUNCTION: check_appointment_conflict()
CREATE FUNCTION public.check_appointment_conflict() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  _duration integer;
  _end timestamptz;
  _business_hours jsonb;
  _day_key text;
  _day jsonb;
  _settings jsonb;
  _opens_at text;
  _closes_at text;
  _is_open boolean;
  _local_start timestamp;
  _local_end timestamp;
  _min_advance integer;
  _window_days integer;
  _validate_schedule boolean;
BEGIN
  SELECT COALESCE(NEW.duration_minutes, s.duration_minutes, 30), COALESCE(c.business_hours, '{}'::jsonb)
    INTO _duration, _business_hours
  FROM public.company c
  LEFT JOIN public.service s ON s.id = NEW.service_id
  WHERE c.id = NEW.company_id;

  _duration := COALESCE(_duration, 30);
  _end := NEW.scheduled_at + (_duration || ' minutes')::interval;

  IF NEW.status IN ('cancelado'::appointment_status, 'nao_compareceu'::appointment_status) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    _validate_schedule := true;
  ELSE
    _validate_schedule :=
      NEW.scheduled_at IS DISTINCT FROM OLD.scheduled_at
      OR NEW.professional_id IS DISTINCT FROM OLD.professional_id
      OR NEW.service_id IS DISTINCT FROM OLD.service_id OR NEW.service_ids IS DISTINCT FROM OLD.service_ids;
  END IF;

  IF _validate_schedule AND NEW.source = 'online'::appointment_source THEN
    _local_start := NEW.scheduled_at AT TIME ZONE 'America/Sao_Paulo';
    _local_end := _end AT TIME ZONE 'America/Sao_Paulo';
    _day_key := (ARRAY['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'])[
      EXTRACT(DOW FROM _local_start)::integer + 1
    ];

    IF _business_hours ? _day_key THEN
      _day := _business_hours -> _day_key;
      IF _day IS NULL OR jsonb_typeof(_day) = 'null' THEN
        RAISE EXCEPTION 'A barbearia está fechada nesse dia' USING ERRCODE = 'P0001';
      END IF;

      _is_open := CASE
        WHEN jsonb_typeof(_day -> 'enabled') = 'boolean' THEN (_day ->> 'enabled')::boolean
        WHEN jsonb_typeof(_day -> 'open') = 'boolean' THEN (_day ->> 'open')::boolean
        ELSE true
      END;
      IF NOT _is_open THEN
        RAISE EXCEPTION 'A barbearia está fechada nesse dia' USING ERRCODE = 'P0001';
      END IF;

      _opens_at := COALESCE(
        _day ->> 'from',
        CASE WHEN jsonb_typeof(_day -> 'open') = 'string' THEN _day ->> 'open' END
      );
      _closes_at := COALESCE(_day ->> 'to', _day ->> 'close');
      IF _opens_at IS NOT NULL AND _closes_at IS NOT NULL AND (
        _local_start < (_local_start::date + _opens_at::time)
        OR _local_end > (_local_start::date + _closes_at::time)
      ) THEN
        RAISE EXCEPTION 'Horário fora do expediente da barbearia' USING ERRCODE = 'P0001';
      END IF;
    END IF;

    _settings := COALESCE(
      _business_hours -> '_settings',
      _business_hours -> 'settings',
      '{}'::jsonb
    );
    _min_advance := LEAST(
      10080,
      GREATEST(0, COALESCE((_settings ->> 'min_advance_minutes')::integer, 0))
    );
    _window_days := LEAST(
      90,
      GREATEST(1, COALESCE((_settings ->> 'booking_window_days')::integer, 90))
    );

    IF NEW.scheduled_at < now() + (_min_advance || ' minutes')::interval THEN
      RAISE EXCEPTION 'Esse horário não respeita a antecedência mínima' USING ERRCODE = 'P0001';
    END IF;
    IF NEW.scheduled_at > now() + (_window_days || ' days')::interval THEN
      RAISE EXCEPTION 'Esse horário está fora da janela de agendamento' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.appointment a
    LEFT JOIN public.service s ON s.id = a.service_id
    WHERE a.professional_id = NEW.professional_id
      AND a.company_id = NEW.company_id
      AND a.status NOT IN (
        'cancelado'::appointment_status,
        'nao_compareceu'::appointment_status
      )
      AND (TG_OP = 'INSERT' OR a.id <> NEW.id)
      AND tstzrange(
            a.scheduled_at,
            a.scheduled_at + (COALESCE(a.duration_minutes, s.duration_minutes, 30) || ' minutes')::interval,
            '[)'
          ) && tstzrange(NEW.scheduled_at, _end, '[)')
  ) THEN
    RAISE EXCEPTION 'Esse horário acabou de ser reservado, escolha outro' USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

-- [public] FUNCTION: check_appointment_schedule_block()
CREATE FUNCTION public.check_appointment_schedule_block() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  _duration integer;
BEGIN
  IF NEW.status IN ('cancelado'::appointment_status, 'nao_compareceu'::appointment_status) THEN
    RETURN NEW;
  END IF;
  SELECT COALESCE(duration_minutes, 30) INTO _duration
    FROM public.service WHERE id = NEW.service_id;
  IF EXISTS (
    SELECT 1 FROM public.schedule_block b
    WHERE b.company_id = NEW.company_id
      AND (b.professional_id IS NULL OR b.professional_id = NEW.professional_id)
      AND tstzrange(b.starts_at, b.ends_at, '[)') &&
          tstzrange(NEW.scheduled_at, NEW.scheduled_at + (COALESCE(NEW.duration_minutes, _duration, 30) || ' minutes')::interval, '[)')
  ) THEN
    RAISE EXCEPTION
      USING ERRCODE = 'P0001', MESSAGE = 'Este horário está bloqueado na agenda';
  END IF;
  RETURN NEW;
END;
$$;

-- [public] FUNCTION: check_operational_company_references()
CREATE FUNCTION public.check_operational_company_references() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE _row jsonb := to_jsonb(NEW); _ref record; _id uuid; _valid boolean;
BEGIN
 IF TG_OP='UPDATE' AND NEW.company_id IS DISTINCT FROM OLD.company_id THEN RAISE EXCEPTION 'Não é permitido transferir este registro para outra barbearia'; END IF;
 FOR _ref IN SELECT * FROM (VALUES
  ('product_id','product'),('professional_id','professional'),('service_id','service'),
  ('customer_id','customer'),('appointment_id','appointment'),('sale_id','sale'),
  ('cash_session_id','cash_session'),('financial_entry_id','financial_entry')
 ) AS refs(field_name,table_name) LOOP
  _id := NULLIF(_row->>_ref.field_name,'')::uuid;
  IF _id IS NOT NULL THEN
   EXECUTE format('SELECT EXISTS(SELECT 1 FROM public.%I WHERE id=$1 AND company_id=$2)',_ref.table_name) INTO _valid USING _id,NEW.company_id;
   IF NOT _valid THEN RAISE EXCEPTION 'Registro vinculado não pertence a esta barbearia'; END IF;
  END IF;
 END LOOP;
 RETURN NEW;
END; $_$;

-- [public] FUNCTION: check_professional_schedule_and_service()
CREATE FUNCTION public.check_professional_schedule_and_service() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  _duration integer;
  _work_schedule jsonb;
  _day_key text;
  _day jsonb;
  _enabled boolean;
  _from text;
  _to text;
  _local_start timestamp;
  _local_end timestamp;
BEGIN
  IF NEW.status IN ('cancelado'::appointment_status, 'nao_compareceu'::appointment_status) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.scheduled_at IS NOT DISTINCT FROM OLD.scheduled_at AND NEW.professional_id IS NOT DISTINCT FROM OLD.professional_id AND NEW.service_id IS NOT DISTINCT FROM OLD.service_id AND NEW.service_ids IS NOT DISTINCT FROM OLD.service_ids AND OLD.status NOT IN ('cancelado','nao_compareceu') THEN RETURN NEW; END IF;

  IF EXISTS (SELECT 1 FROM public.professional_service ps WHERE ps.service_id = NEW.service_id)
     AND NOT EXISTS (
       SELECT 1 FROM public.professional_service ps
       WHERE ps.service_id = NEW.service_id AND ps.professional_id = NEW.professional_id
     ) THEN
    RAISE EXCEPTION 'O profissional escolhido não executa este serviço' USING ERRCODE = 'P0001';
  END IF;

  SELECT COALESCE(p.work_schedule, '{}'::jsonb), COALESCE(NEW.duration_minutes, s.duration_minutes, 30)
    INTO _work_schedule, _duration
  FROM public.professional p
  JOIN public.service s ON s.id = NEW.service_id AND s.company_id = NEW.company_id
  WHERE p.id = NEW.professional_id AND p.company_id = NEW.company_id AND p.active AND s.active;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profissional ou serviço indisponível' USING ERRCODE = 'P0001';
  END IF;

  IF COALESCE((_work_schedule ->> 'inherit_company')::boolean, false) THEN
    RETURN NEW;
  END IF;

  _local_start := NEW.scheduled_at AT TIME ZONE 'America/Sao_Paulo';
  _local_end := (NEW.scheduled_at + (_duration || ' minutes')::interval)
    AT TIME ZONE 'America/Sao_Paulo';
  _day_key := (ARRAY['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'])[
    EXTRACT(DOW FROM _local_start)::integer + 1
  ];

  IF _work_schedule ? _day_key THEN
    _day := _work_schedule -> _day_key;
    IF _day IS NULL OR jsonb_typeof(_day)='null' THEN RAISE EXCEPTION 'O profissional não atende nesse dia'; END IF;
    _enabled := CASE
      WHEN jsonb_typeof(_day -> 'enabled') = 'boolean' THEN (_day ->> 'enabled')::boolean
      WHEN jsonb_typeof(_day -> 'open') = 'boolean' THEN (_day ->> 'open')::boolean
      ELSE true
    END;
    IF NOT _enabled THEN
      RAISE EXCEPTION 'O profissional não atende nesse dia' USING ERRCODE = 'P0001';
    END IF;

    _from := COALESCE(
      _day ->> 'from',
      CASE WHEN jsonb_typeof(_day -> 'open') = 'string' THEN _day ->> 'open' END
    );
    _to := COALESCE(_day ->> 'to', _day ->> 'close');
    IF _from IS NOT NULL AND _to IS NOT NULL AND (
      _local_start < (_local_start::date + _from::time)
      OR _local_end > (_local_start::date + _to::time)
    ) THEN
      RAISE EXCEPTION 'Horário fora da disponibilidade do profissional' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- [public] FUNCTION: check_schedule_block_appointments()
CREATE FUNCTION public.check_schedule_block_appointments() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.appointment a
    LEFT JOIN public.service s ON s.id = a.service_id
    WHERE a.company_id = NEW.company_id
      AND (NEW.professional_id IS NULL OR a.professional_id = NEW.professional_id)
      AND a.status NOT IN ('cancelado'::appointment_status, 'nao_compareceu'::appointment_status)
      AND tstzrange(a.scheduled_at, a.scheduled_at + (COALESCE(a.duration_minutes, s.duration_minutes, 30) || ' minutes')::interval, '[)') &&
          tstzrange(NEW.starts_at, NEW.ends_at, '[)')
  ) THEN
    RAISE EXCEPTION 'Há um agendamento ativo neste período. Reagende ou cancele antes de bloquear.'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

-- [public] FUNCTION: claim_appointment_reminders()
CREATE FUNCTION public.claim_appointment_reminders() RETURNS SETOF public.appointment_reminder_job
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
 PERFORM public.enqueue_appointment_reminders();
 UPDATE public.automation_health SET last_worker_at=now() WHERE id='appointment_reminders';
 RETURN QUERY UPDATE public.appointment_reminder_job j SET status='processing',claimed_at=now(),attempts=attempts+1
 WHERE id IN(SELECT id FROM public.appointment_reminder_job WHERE status IN ('queued','failed') AND next_attempt_at<=now() AND due_at>now()-interval '30 minutes' AND attempts<3 ORDER BY due_at FOR UPDATE SKIP LOCKED LIMIT 8) RETURNING j.*;
END $$;

-- [public] FUNCTION: claim_manual_reminder(uuid, text, timestamp with time zone)
CREATE FUNCTION public.claim_manual_reminder(_appointment_id uuid, _event_key text, _scheduled_at timestamp with time zone) RETURNS public.appointment_reminder_job
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE job public.appointment_reminder_job;
BEGIN
 IF _event_key NOT IN ('reminder_24h','reminder_2h') THEN RAISE EXCEPTION 'Evento inválido'; END IF;
 INSERT INTO public.appointment_reminder_job(company_id,appointment_id,scheduled_at,event_key,due_at)
 SELECT company_id,id,scheduled_at,_event_key,now() FROM public.appointment WHERE id=_appointment_id AND scheduled_at=_scheduled_at AND status IN ('agendado','confirmado') AND scheduled_at>now() ON CONFLICT DO NOTHING;
 SELECT * INTO job FROM public.appointment_reminder_job WHERE appointment_id=_appointment_id AND scheduled_at=_scheduled_at AND event_key=_event_key FOR UPDATE;
 IF job.id IS NULL THEN RAISE EXCEPTION 'Agendamento encerrado ou alterado'; END IF;
 IF job.status IN ('sent','processing','uncertain') THEN RAISE EXCEPTION 'Este lembrete já foi enviado ou está sendo conferido. Verifique a conversa antes de reenviar.'; END IF;
 UPDATE public.appointment_reminder_job SET status='processing',claimed_at=now(),attempts=attempts+1 WHERE id=job.id RETURNING * INTO job;
 RETURN job;
END $$;

-- [public] FUNCTION: close_sale(uuid, text, integer)
CREATE FUNCTION public.close_sale(_sale_id uuid, _forma_pagamento text DEFAULT NULL::text, _desconto_cents integer DEFAULT NULL::integer) RETURNS public.sale
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE total integer; discount integer; method text;
BEGIN
 SELECT COALESCE(_desconto_cents,desconto_cents,0),COALESCE(_forma_pagamento,forma_pagamento) INTO discount,method FROM public.sale WHERE id=_sale_id;
 SELECT COALESCE(sum(preco_cents*quantidade),0)-discount INTO total FROM public.sale_item WHERE sale_id=_sale_id;
 RETURN public.close_sale_v2(_sale_id,CASE WHEN total=0 THEN '[]'::jsonb ELSE jsonb_build_array(jsonb_build_object('method',method,'amount_cents',total)) END,discount);
END $$;

-- [public] FUNCTION: close_sale_core(uuid, text, integer)
CREATE FUNCTION public.close_sale_core(_sale_id uuid, _forma_pagamento text DEFAULT NULL::text, _desconto_cents integer DEFAULT NULL::integer) RETURNS public.sale
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  s public.sale;
  _total integer := 0;
  _item record;
  _pct numeric;
  _existing uuid;
  _amount numeric;
  _svc_count integer := 0;
  _stock integer;
BEGIN
  SELECT * INTO s FROM public.sale WHERE id = _sale_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Comanda não encontrada'; END IF;
  IF NOT public.can_manage_company(s.company_id, ARRAY['owner','admin','recepcao','financeiro']) THEN RAISE EXCEPTION 'Sem acesso a esta comanda'; END IF;
  IF s.status = 'fechada' THEN RETURN s; END IF;
  IF s.status = 'cancelada' THEN RAISE EXCEPTION 'Comanda cancelada'; END IF;
  IF COALESCE(_forma_pagamento, s.forma_pagamento, '') NOT IN ('dinheiro','pix','cartao_credito','cartao_debito','outro') THEN
    RAISE EXCEPTION 'Escolha uma forma de pagamento válida';
  END IF;

  FOR _item IN SELECT * FROM public.sale_item WHERE sale_id = _sale_id ORDER BY created_at, id LOOP
    IF _item.company_id <> s.company_id OR _item.quantidade <= 0 OR _item.preco_cents < 0 THEN RAISE EXCEPTION 'Item inválido'; END IF;
    IF _item.professional_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.professional WHERE id=_item.professional_id AND company_id=s.company_id) THEN RAISE EXCEPTION 'Profissional inválido'; END IF;
    IF _item.tipo='servico' AND _item.ref_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.service WHERE id=_item.ref_id AND company_id=s.company_id) THEN RAISE EXCEPTION 'Serviço inválido'; END IF;
    _pct := NULL;
    IF _item.tipo = 'servico' AND _item.professional_id IS NOT NULL AND _item.ref_id IS NOT NULL THEN
      SELECT comissao_percentual INTO _pct
      FROM public.professional_service
      WHERE professional_id = _item.professional_id AND service_id = _item.ref_id;
    END IF;
    IF _pct IS NULL AND _item.professional_id IS NOT NULL THEN
      SELECT comissao_percentual INTO _pct
      FROM public.professional WHERE id = _item.professional_id;
    END IF;
    _pct := COALESCE(_pct, 0);

    UPDATE public.sale_item
      SET comissao_percentual = _pct,
          comissao_cents = floor((_item.preco_cents * _item.quantidade) * _pct / 100)::integer
      WHERE id = _item.id;
    _total := _total + _item.preco_cents * _item.quantidade;

    IF _item.tipo = 'produto' AND _item.ref_id IS NOT NULL THEN
      SELECT estoque INTO _stock
      FROM public.product
      WHERE id = _item.ref_id AND company_id = s.company_id
      FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Produto da comanda não foi encontrado'; END IF;
      IF _stock IS NOT NULL THEN
        IF _stock < _item.quantidade THEN
          RAISE EXCEPTION 'Estoque insuficiente para %', _item.descricao;
        END IF;
        UPDATE public.product SET estoque = estoque - _item.quantidade WHERE id = _item.ref_id;
        UPDATE public.inventory_movement
          SET movement_type = 'saida',
              reason = 'Venda na comanda',
              reference_type = 'sale',
              reference_id = s.id
          WHERE id = (
            SELECT id FROM public.inventory_movement
            WHERE product_id = _item.ref_id AND reference_id IS NULL
            ORDER BY created_at DESC LIMIT 1
          );
      END IF;
    END IF;
    IF _item.tipo = 'servico' THEN _svc_count := _svc_count + _item.quantidade; END IF;
  END LOOP;

  IF COALESCE(_desconto_cents, s.desconto_cents, 0) < 0 OR COALESCE(_desconto_cents, s.desconto_cents, 0) > _total THEN RAISE EXCEPTION 'Desconto inválido'; END IF;
  IF _total = 0 THEN RAISE EXCEPTION 'Adicione ao menos um item à comanda'; END IF;
  _total := GREATEST(0, _total - COALESCE(_desconto_cents, s.desconto_cents, 0));
  UPDATE public.sale
    SET status = 'fechada',
        closed_at = now(),
        total_cents = _total,
        desconto_cents = COALESCE(_desconto_cents, desconto_cents),
        forma_pagamento = COALESCE(_forma_pagamento, forma_pagamento)
    WHERE id = _sale_id
    RETURNING * INTO s;

  SELECT id INTO _existing FROM public.financial_entry
  WHERE company_id = s.company_id AND category = 'sale:' || s.id::text LIMIT 1;
  _amount := s.total_cents::numeric / 100;
  IF _existing IS NULL THEN
    INSERT INTO public.financial_entry (
      company_id, type, status, amount, date, description, category, reference_appointment_id
    ) VALUES (
      s.company_id, 'entrada'::financial_type, 'confirmado'::financial_status,
      _amount, (now() AT TIME ZONE 'America/Sao_Paulo')::date, 'Comanda ' || s.forma_pagamento,
      'sale:' || s.id::text, s.appointment_id
    );
  ELSE
    UPDATE public.financial_entry
      SET amount = _amount,
          date = (now() AT TIME ZONE 'America/Sao_Paulo')::date,
          description = 'Comanda ' || s.forma_pagamento,
          reference_appointment_id = s.appointment_id
      WHERE id = _existing;
  END IF;

  IF s.appointment_id IS NOT NULL THEN
    UPDATE public.appointment
      SET status = 'concluido'::appointment_status, completed_at = now()
      WHERE id = s.appointment_id AND status <> 'concluido'::appointment_status;
  END IF;
  IF s.customer_id IS NOT NULL AND _svc_count > 0 THEN
    UPDATE public.customer
      SET fidelidade_contador = fidelidade_contador + _svc_count
      WHERE id = s.customer_id
        AND EXISTS (
          SELECT 1 FROM public.company c
          WHERE c.id = s.company_id AND c.fidelidade_ativa
        );
  END IF;
  RETURN s;
END;
$$;

-- [public] FUNCTION: close_sale_v2(uuid, jsonb, integer)
CREATE FUNCTION public.close_sale_v2(_sale_id uuid, _payments jsonb, _discount_cents integer DEFAULT 0) RETURNS public.sale
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE s public.sale; item record; period public.club_period; covered integer:=0; gross integer; paid integer;
 used integer; points integer; payment jsonb; cash_id uuid;
BEGIN
 SELECT * INTO s FROM public.sale WHERE id=_sale_id FOR UPDATE;
 IF s.id IS NULL OR NOT public.can_manage_company(s.company_id,ARRAY['owner','admin','financeiro','recepcao']) THEN RAISE EXCEPTION 'Sem acesso à comanda'; END IF;
 IF s.status='fechada' THEN RETURN s; END IF;
 IF s.status<>'aberta' THEN RAISE EXCEPTION 'Comanda não está aberta'; END IF;
 -- All item writers lock the same sale, preventing edits during closing.
 SELECT COALESCE(sum(preco_cents*quantidade),0) INTO gross FROM public.sale_item WHERE sale_id=s.id;
 FOR item IN SELECT * FROM public.sale_item WHERE sale_id=s.id AND club_period_id IS NOT NULL ORDER BY club_period_id,id LOOP
  SELECT * INTO period FROM public.club_period WHERE id=item.club_period_id FOR UPDATE;
  IF period.id IS NULL OR period.company_id<>s.company_id OR period.customer_id IS DISTINCT FROM s.customer_id
    OR now()<period.starts_at OR now()>=period.ends_at OR item.tipo<>'servico'
    OR NOT EXISTS(SELECT 1 FROM public.club_member WHERE id=period.member_id AND status='ativo')
    OR (cardinality(period.eligible_service_ids)>0 AND NOT item.ref_id=ANY(period.eligible_service_ids))
  THEN RAISE EXCEPTION 'O clube não cobre este serviço ou está vencido'; END IF;
  SELECT COALESCE(sum(quantity),0) INTO used FROM public.club_usage WHERE period_id=period.id;
  IF used+item.quantidade>period.quota THEN RAISE EXCEPTION 'Saldo de serviços do clube insuficiente'; END IF;
  INSERT INTO public.club_usage(company_id,period_id,sale_id,sale_item_id,quantity,kind)
   VALUES(s.company_id,period.id,s.id,item.id,item.quantidade,'use');
  covered:=covered+item.preco_cents*item.quantidade;
 END LOOP;
 IF _discount_cents IS NULL OR _discount_cents<0 OR _discount_cents>gross-covered THEN RAISE EXCEPTION 'Desconto inválido'; END IF;
 IF _payments IS NULL OR jsonb_typeof(_payments)<>'array' OR jsonb_array_length(_payments)>10 THEN RAISE EXCEPTION 'Pagamentos inválidos'; END IF;
 paid:=0;
 FOR payment IN SELECT value FROM jsonb_array_elements(_payments) LOOP
  IF payment->>'method' NOT IN ('dinheiro','pix','cartao_credito','cartao_debito','outro') OR payment->>'method' IS NULL
    OR (payment->>'amount_cents') IS NULL OR (payment->>'amount_cents')!~'^[0-9]+$' OR (payment->>'amount_cents')::bigint<=0
  THEN RAISE EXCEPTION 'Informe forma e valor de cada pagamento'; END IF;
  paid:=paid+(payment->>'amount_cents')::integer;
 END LOOP;
 IF paid<>gross-covered-_discount_cents THEN RAISE EXCEPTION 'A soma dos pagamentos deve ser igual ao total da comanda'; END IF;
 SELECT COALESCE(sum(quantidade),0) INTO points FROM public.sale_item WHERE sale_id=s.id AND tipo='servico';
 IF NOT EXISTS(SELECT 1 FROM public.company WHERE id=s.company_id AND fidelidade_ativa) THEN points:=0; END IF;
 s:=public.close_sale_core(s.id,'outro',covered+_discount_cents);
 UPDATE public.sale SET club_discount_cents=covered,loyalty_credited=points,
 forma_pagamento=CASE WHEN jsonb_array_length(_payments)=0 THEN 'clube' WHEN jsonb_array_length(_payments)=1 THEN _payments->0->>'method' ELSE 'dividido' END
 WHERE id=s.id RETURNING * INTO s;
 UPDATE public.financial_entry SET description='Comanda '||s.forma_pagamento WHERE company_id=s.company_id AND category='sale:'||s.id;
 SELECT id INTO cash_id FROM public.cash_session WHERE company_id=s.company_id AND status='open' FOR UPDATE;
 FOR payment IN SELECT value FROM jsonb_array_elements(_payments) LOOP
  INSERT INTO public.sale_payment(company_id,sale_id,method,amount_cents) VALUES(s.company_id,s.id,payment->>'method',(payment->>'amount_cents')::integer);
  IF payment->>'method'='dinheiro' AND cash_id IS NOT NULL THEN
   INSERT INTO public.cash_movement(company_id,cash_session_id,movement_type,payment_method,amount,description)
   VALUES(s.company_id,cash_id,'entrada','dinheiro',(payment->>'amount_cents')::numeric/100,'Comanda '||s.id);
  END IF;
 END LOOP;
 RETURN s;
END $_$;

-- [public] FUNCTION: confirm_appointment_by_token(text)
CREATE FUNCTION public.confirm_appointment_by_token(_token text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE _id uuid; _status appointment_status;
BEGIN
  SELECT id, status INTO _id, _status FROM public.appointment WHERE confirm_token = _token;
  IF _id IS NULL THEN RETURN false; END IF;
  IF _status IN ('cancelado','concluido','nao_compareceu') THEN RETURN false; END IF;
  UPDATE public.appointment SET status='confirmado', confirmed_at=now() WHERE id = _id;
  RETURN true;
END $$;

-- [public] FUNCTION: create_internal_appointment(uuid, uuid, uuid, uuid, text, text, text, timestamp with time zone, text)
CREATE FUNCTION public.create_internal_appointment(_company_id uuid, _customer_id uuid, _professional_id uuid, _service_id uuid, _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone, _notes text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE
  _customer public.customer;
  _professional public.professional;
  _service public.service;
  _appointment_id uuid;
BEGIN
  IF NOT public.can_manage_company(_company_id, ARRAY['owner','admin','recepcao']) THEN RAISE EXCEPTION 'Sem acesso a esta barbearia'; END IF;

  SELECT * INTO _professional FROM public.professional
  WHERE id = _professional_id AND company_id = _company_id AND active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profissional indisponível'; END IF;
  SELECT * INTO _service FROM public.service
  WHERE id = _service_id AND company_id = _company_id AND active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Serviço indisponível'; END IF;

  IF _customer_id IS NOT NULL THEN
    SELECT * INTO _customer FROM public.customer
    WHERE id = _customer_id AND company_id = _company_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Cliente não encontrado'; END IF;
  ELSE
    IF NULLIF(trim(_customer_name), '') IS NULL
       OR public.canonical_company_phone(_company_id, _customer_phone) IS NULL THEN
      RAISE EXCEPTION 'Informe nome e WhatsApp válido do cliente';
    END IF;
    IF NULLIF(trim(COALESCE(_customer_email, '')), '') IS NOT NULL
       AND lower(trim(_customer_email)) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
      RAISE EXCEPTION 'Informe um e-mail válido';
    END IF;
    INSERT INTO public.customer (company_id, name, phone, email)
    VALUES (
      _company_id,
      trim(_customer_name),
      trim(_customer_phone),
      NULLIF(lower(trim(COALESCE(_customer_email, ''))), '')
    )
    RETURNING * INTO _customer;
  END IF;

  INSERT INTO public.appointment (
    company_id, customer_id, professional_id, service_id,
    customer_name, customer_phone, professional_name, service_name,
    price, scheduled_at, source, status, notes
  ) VALUES (
    _company_id, _customer.id, _professional.id, _service.id,
    _customer.name, _customer.phone, _professional.name, _service.name,
    _service.price, _scheduled_at, 'interno'::appointment_source,
    'agendado'::appointment_status, NULLIF(trim(COALESCE(_notes, '')), '')
  )
  RETURNING id INTO _appointment_id;
  RETURN _appointment_id;
END;
$_$;

-- [public] FUNCTION: create_internal_booking_series(uuid, uuid, uuid, uuid[], text, text, text, timestamp with time zone, text, integer, integer)
CREATE FUNCTION public.create_internal_booking_series(_company_id uuid, _customer_id uuid, _professional_id uuid, _service_ids uuid[], _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone, _notes text DEFAULT NULL::text, _occurrences integer DEFAULT 1, _interval_weeks integer DEFAULT 1) RETURNS uuid[]
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE _id uuid; ids uuid[]:='{}'; customer_id uuid:=_customer_id; series uuid:=gen_random_uuid(); occurrence timestamptz; i integer;
BEGIN
 IF NOT public.can_manage_company(_company_id,ARRAY['owner','admin','recepcao']) THEN RAISE EXCEPTION 'Sem permissão'; END IF;
 IF _occurrences NOT BETWEEN 1 AND 12 OR _interval_weeks NOT IN (1,2,4) OR COALESCE(cardinality(_service_ids),0) NOT BETWEEN 1 AND 6 THEN RAISE EXCEPTION 'Recorrência ou serviços inválidos'; END IF;
 FOR i IN 0.._occurrences-1 LOOP
  occurrence:=((_scheduled_at AT TIME ZONE 'America/Sao_Paulo')+(i*_interval_weeks*7)*interval '1 day') AT TIME ZONE 'America/Sao_Paulo';
  BEGIN
   _id:=public.create_internal_appointment(_company_id,customer_id,_professional_id,_service_ids[1],_customer_name,_customer_phone,_customer_email,occurrence,_notes);
   UPDATE public.appointment SET service_ids=_service_ids,series_id=CASE WHEN _occurrences>1 THEN series END WHERE appointment.id=_id RETURNING appointment.customer_id INTO customer_id;
  EXCEPTION WHEN OTHERS THEN RAISE EXCEPTION 'Não foi possível reservar em %: %. Nenhum horário desta sequência foi criado.',to_char(occurrence AT TIME ZONE 'America/Sao_Paulo','DD/MM/YYYY HH24:MI'),SQLERRM; END;
  ids:=array_append(ids,_id);
 END LOOP;
 RETURN ids;
END $$;

-- [public] FUNCTION: create_public_appointment(uuid, uuid, uuid, text, text, text, timestamp with time zone)
CREATE FUNCTION public.create_public_appointment(_company_id uuid, _professional_id uuid, _service_id uuid, _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  _professional public.professional;
  _service public.service;
  _customer_id uuid;
  _appointment_id uuid;
BEGIN
  IF length(trim(COALESCE(_customer_name, ''))) < 2
     OR length(trim(_customer_name)) > 120 THEN
    RAISE EXCEPTION 'Informe o nome do cliente' USING ERRCODE = 'P0001';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.company c
    WHERE c.id = _company_id
      AND c.slug IS NOT NULL
      AND c.status_cobranca NOT IN (
        'suspenso'::status_cobranca,
        'cancelado'::status_cobranca
      )
  ) THEN
    RAISE EXCEPTION 'Barbearia indisponível' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO _professional FROM public.professional
  WHERE id = _professional_id AND company_id = _company_id AND active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profissional indisponível' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO _service FROM public.service
  WHERE id = _service_id AND company_id = _company_id AND active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Serviço indisponível' USING ERRCODE = 'P0001';
  END IF;

  _customer_id := public.upsert_customer_public_v2(
    _company_id,
    _customer_name,
    _customer_phone,
    _customer_email
  );

  IF (
    SELECT count(*) FROM public.appointment a
    WHERE a.company_id = _company_id
      AND a.customer_id = _customer_id
      AND a.created_at > now() - interval '10 minutes'
  ) >= 3 THEN
    RAISE EXCEPTION 'Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.'
      USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.appointment (
    company_id,
    customer_id,
    professional_id,
    service_id,
    customer_name,
    customer_phone,
    professional_name,
    service_name,
    price,
    scheduled_at,
    source,
    status
  ) VALUES (
    _company_id,
    _customer_id,
    _professional.id,
    _service.id,
    trim(_customer_name),
    trim(_customer_phone),
    _professional.name,
    _service.name,
    _service.price,
    _scheduled_at,
    'online'::appointment_source,
    'agendado'::appointment_status
  )
  RETURNING id INTO _appointment_id;

  RETURN _appointment_id;
END;
$$;

-- [public] FUNCTION: create_public_booking_bundle(uuid, uuid, uuid[], text, text, text, timestamp with time zone)
CREATE FUNCTION public.create_public_booking_bundle(_company_id uuid, _professional_id uuid, _service_ids uuid[], _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE _id uuid;
BEGIN
 IF COALESCE(cardinality(_service_ids),0) NOT BETWEEN 1 AND 6 THEN RAISE EXCEPTION 'Escolha de um a seis serviços'; END IF;
 _id:=public.create_public_appointment(_company_id,_professional_id,_service_ids[1],_customer_name,_customer_phone,_customer_email,_scheduled_at);
 UPDATE public.appointment SET service_ids=_service_ids WHERE appointment.id=_id;
 RETURN _id;
END $$;

-- [public] FUNCTION: current_company_id()
CREATE FUNCTION public.current_company_id() RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT company_id FROM public.company_user
  WHERE user_id = auth.uid() AND ativo = true
  ORDER BY created_at ASC LIMIT 1
$$;

-- [public] FUNCTION: enqueue_appointment_reminders()
CREATE FUNCTION public.enqueue_appointment_reminders() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
 UPDATE public.automation_health SET last_tick_at=now() WHERE id='appointment_reminders';
 UPDATE public.appointment_reminder_job j SET status='skipped',last_error='Reserva alterada, encerrada ou automação desativada',finished_at=now()
 WHERE status IN ('queued','failed') AND NOT EXISTS(SELECT 1 FROM public.appointment a JOIN public.company c ON c.id=a.company_id WHERE a.id=j.appointment_id AND a.scheduled_at=j.scheduled_at AND a.status IN ('agendado','confirmado') AND a.scheduled_at>now() AND c.automatic_reminders AND c.status_cobranca IN ('ativo','trial'));
 UPDATE public.appointment_reminder_job SET status='skipped',last_error='Prazo de envio encerrado ou limite de tentativas atingido',finished_at=now() WHERE status IN ('queued','failed') AND (due_at<now()-interval '30 minutes' OR attempts>=3);
 UPDATE public.appointment_reminder_job SET status='uncertain',last_error='O processamento foi interrompido. Confira a conversa antes de reenviar.',finished_at=now() WHERE status='processing' AND claimed_at<now()-interval '10 minutes';
 INSERT INTO public.appointment_reminder_job(company_id,appointment_id,scheduled_at,event_key,due_at)
 SELECT a.company_id,a.id,a.scheduled_at,e.key,a.scheduled_at-e.lead
 FROM public.appointment a JOIN public.company c ON c.id=a.company_id
 CROSS JOIN (VALUES('reminder_24h',interval '24 hours'),('reminder_2h',interval '2 hours')) e(key,lead)
 WHERE c.automatic_reminders AND c.status_cobranca IN ('ativo','trial') AND a.status IN ('agendado','confirmado')
 AND a.scheduled_at>now() AND a.scheduled_at-e.lead BETWEEN now()-interval '15 minutes' AND now()
 AND NOT EXISTS(SELECT 1 FROM public.whatsapp_message_template t WHERE t.company_id=a.company_id AND t.event_key=e.key AND NOT t.active)
 AND NOT EXISTS(SELECT 1 FROM public.whatsapp_message_log l WHERE l.appointment_id=a.id AND l.event_key=e.key AND l.status IN ('sent','delivered','read') AND l.sent_at>=a.scheduled_at-e.lead-interval '15 minutes')
 ON CONFLICT DO NOTHING;
END $$;

-- [public] FUNCTION: get_appointment_by_token(text)
CREATE FUNCTION public.get_appointment_by_token(_token text) RETURNS TABLE(id uuid, scheduled_at timestamp with time zone, status public.appointment_status, confirmed_at timestamp with time zone, service_name text, professional_name text, customer_name text, company_id uuid, company_nome text, company_primary_color text, company_telefone text, company_endereco text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT a.id, a.scheduled_at, a.status, a.confirmed_at,
         COALESCE(a.service_name, s.name),
         COALESCE(a.professional_name, p.name),
         a.customer_name,
         c.id, COALESCE(c.nome_fantasia, c.name), c.primary_color, c.telefone_comercial, c.endereco
  FROM public.appointment a
  JOIN public.company c ON c.id = a.company_id
  LEFT JOIN public.service s ON s.id = a.service_id
  LEFT JOIN public.professional p ON p.id = a.professional_id
  WHERE a.confirm_token = _token
  LIMIT 1;
$$;

-- [public] FUNCTION: get_busy_slots(uuid, uuid, date)
CREATE FUNCTION public.get_busy_slots(_company_id uuid, _professional_id uuid, _date date) RETURNS TABLE(starts_at timestamp with time zone, ends_at timestamp with time zone)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT a.scheduled_at,
         a.scheduled_at + (COALESCE(a.duration_minutes, s.duration_minutes, 30) || ' minutes')::interval
  FROM public.appointment a
  LEFT JOIN public.service s ON s.id = a.service_id
  WHERE a.company_id = _company_id
    AND a.professional_id = _professional_id
    AND a.scheduled_at >= (_date::timestamp AT TIME ZONE 'America/Sao_Paulo')
    AND a.scheduled_at <  ((_date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo')
    AND a.status NOT IN ('cancelado'::appointment_status, 'nao_compareceu'::appointment_status)
    AND EXISTS (
      SELECT 1 FROM public.company c
      WHERE c.id = _company_id AND c.slug IS NOT NULL
        AND c.status_cobranca NOT IN ('suspenso'::status_cobranca, 'cancelado'::status_cobranca)
    )
  UNION ALL
  SELECT greatest(b.starts_at, (_date::timestamp AT TIME ZONE 'America/Sao_Paulo')),
         least(b.ends_at, ((_date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo'))
  FROM public.schedule_block b
  WHERE b.company_id = _company_id
    AND (b.professional_id IS NULL OR b.professional_id = _professional_id)
    AND b.starts_at < ((_date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo')
    AND b.ends_at > (_date::timestamp AT TIME ZONE 'America/Sao_Paulo')
    AND EXISTS (
      SELECT 1 FROM public.company c
      WHERE c.id = _company_id AND c.slug IS NOT NULL
        AND c.status_cobranca NOT IN ('suspenso'::status_cobranca, 'cancelado'::status_cobranca)
    );
$$;

-- [public] FUNCTION: get_busy_slots_v2(uuid, uuid, date, uuid)
CREATE FUNCTION public.get_busy_slots_v2(_company_id uuid, _professional_id uuid, _date date, _exclude_appointment_id uuid DEFAULT NULL::uuid) RETURNS TABLE(starts_at timestamp with time zone, ends_at timestamp with time zone)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT a.scheduled_at,
         a.scheduled_at + (COALESCE(a.duration_minutes, s.duration_minutes, 30) || ' minutes')::interval
  FROM public.appointment a
  LEFT JOIN public.service s ON s.id = a.service_id
  WHERE a.company_id = _company_id
    AND a.professional_id = _professional_id
    AND (_exclude_appointment_id IS NULL OR a.id <> _exclude_appointment_id)
    AND a.scheduled_at >= (_date::timestamp AT TIME ZONE 'America/Sao_Paulo')
    AND a.scheduled_at < ((_date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo')
    AND a.status NOT IN ('cancelado'::appointment_status, 'nao_compareceu'::appointment_status)
  UNION ALL
  SELECT greatest(b.starts_at, (_date::timestamp AT TIME ZONE 'America/Sao_Paulo')),
         least(b.ends_at, ((_date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo'))
  FROM public.schedule_block b
  WHERE b.company_id = _company_id
    AND (b.professional_id IS NULL OR b.professional_id = _professional_id)
    AND b.starts_at < ((_date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo')
    AND b.ends_at > (_date::timestamp AT TIME ZONE 'America/Sao_Paulo');
$$;

-- [public] FUNCTION: get_whatsapp_future_appointments(uuid, text)
CREATE FUNCTION public.get_whatsapp_future_appointments(_company_id uuid, _phone text) RETURNS TABLE(id uuid, scheduled_at timestamp with time zone, status public.appointment_status, service_id uuid, professional_id uuid, service_name text, professional_name text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT
    a.id,
    a.scheduled_at,
    a.status,
    a.service_id,
    a.professional_id,
    COALESCE(a.service_name, s.name),
    COALESCE(a.professional_name, p.name)
  FROM public.appointment a
  LEFT JOIN public.service s ON s.id = a.service_id
  LEFT JOIN public.professional p ON p.id = a.professional_id
  WHERE a.company_id = _company_id
    AND public.canonical_company_phone(_company_id, a.customer_phone) = public.canonical_company_phone(_company_id, _phone)
    AND public.canonical_company_phone(_company_id, _phone) IS NOT NULL
    AND a.scheduled_at >= now()
    AND a.status IN ('agendado'::appointment_status, 'confirmado'::appointment_status)
  ORDER BY a.scheduled_at
  LIMIT 5;
$$;

-- [public] FUNCTION: guard_sale_write()
CREATE FUNCTION public.guard_sale_write() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE parent public.sale;
BEGIN
 IF current_user NOT IN ('anon','authenticated') THEN RETURN COALESCE(NEW,OLD); END IF;
 IF TG_TABLE_NAME='sale_item' THEN
  SELECT * INTO parent FROM public.sale WHERE id=COALESCE(NEW.sale_id,OLD.sale_id) FOR UPDATE;
  IF parent.status<>'aberta' OR (TG_OP='UPDATE' AND (NEW.sale_id<>OLD.sale_id OR NEW.company_id<>OLD.company_id)) THEN RAISE EXCEPTION 'Comanda encerrada não pode ser editada'; END IF;
 ELSE
  IF (TG_OP='INSERT' AND NEW.status<>'aberta') OR (TG_OP<>'INSERT' AND OLD.status<>'aberta') OR (TG_OP='UPDATE' AND NEW.status NOT IN ('aberta','cancelada')) THEN RAISE EXCEPTION 'Utilize fechar ou estornar comanda'; END IF;
 END IF;
 RETURN COALESCE(NEW,OLD);
END $$;

-- [public] FUNCTION: handle_new_user()
CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  -- Garantir que app_config exista (sem promover ninguém)
  INSERT INTO public.app_config (app_name, super_admin_emails)
  SELECT 'BarbeiroPro AI', ARRAY[]::text[]
  WHERE NOT EXISTS (SELECT 1 FROM public.app_config);
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END;
$$;

-- [public] FUNCTION: has_company_access(uuid)
CREATE FUNCTION public.has_company_access(_company_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.company_user
    WHERE company_id = _company_id AND user_id = auth.uid() AND ativo = true
  ) OR EXISTS (
    SELECT 1 FROM public.company WHERE id = _company_id AND created_by = auth.uid()
  );
$$;

-- [public] FUNCTION: has_company_role(uuid, text[])
CREATE FUNCTION public.has_company_role(_company_id uuid, _roles text[]) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.company_user
    WHERE company_id = _company_id
      AND user_id = auth.uid()
      AND ativo = true
      AND role::text = ANY (_roles)
  );
$$;

-- [public] FUNCTION: is_super_admin()
CREATE FUNCTION public.is_super_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'super_admin'
  ) OR EXISTS (
    SELECT 1
    FROM public.app_config c, auth.users u
    WHERE u.id = auth.uid()
      AND lower(u.email) = ANY (SELECT lower(unnest(c.super_admin_emails)))
    LIMIT 1
  );
$$;

-- [public] FUNCTION: lock_company_agenda()
CREATE FUNCTION public.lock_company_agenda() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('agenda:' || NEW.company_id::text, 0));
  RETURN NEW;
END; $$;

-- [public] FUNCTION: log_product_stock_change()
CREATE FUNCTION public.log_product_stock_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  _delta integer;
BEGIN
  IF NEW.estoque IS NULL OR NEW.estoque IS NOT DISTINCT FROM OLD.estoque THEN
    RETURN NEW;
  END IF;
  _delta := NEW.estoque - COALESCE(OLD.estoque, 0);
  IF _delta = 0 THEN RETURN NEW; END IF;
  INSERT INTO public.inventory_movement (
    company_id, product_id, movement_type, quantity, stock_before, stock_after, reason
  ) VALUES (
    NEW.company_id,
    NEW.id,
    CASE WHEN _delta > 0 THEN 'entrada' ELSE 'saida' END,
    abs(_delta),
    OLD.estoque,
    NEW.estoque,
    CASE WHEN _delta > 0 THEN 'Entrada ou ajuste de estoque' ELSE 'Venda ou ajuste de estoque' END
  );
  RETURN NEW;
END;
$$;

-- [public] FUNCTION: mark_subscription_paid(uuid)
CREATE FUNCTION public.mark_subscription_paid(_subscription_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  _company_id uuid;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Apenas o SuperAdmin pode confirmar pagamentos'; END IF;

  UPDATE public.subscription
    SET status = 'active', provider = 'manual', canceled_at = NULL, cancel_at_period_end = false, updated_at = now()
    WHERE id = _subscription_id
    RETURNING company_id INTO _company_id;
  IF _company_id IS NULL THEN RAISE EXCEPTION 'Assinatura não encontrada'; END IF;

  UPDATE public.company SET status_cobranca = 'ativo'::public.status_cobranca
    WHERE id = _company_id;
END;
$$;

-- [public] FUNCTION: operational_report(uuid, date, date)
CREATE FUNCTION public.operational_report(_company_id uuid, _from date, _to date) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE lo timestamptz; hi timestamptz; result jsonb;
BEGIN
 IF NOT public.can_manage_company(_company_id,ARRAY['owner','admin','financeiro']) THEN RAISE EXCEPTION 'Sem acesso aos relatórios'; END IF;
 IF _from IS NULL OR _to IS NULL OR _to<_from OR _to-_from>730 THEN RAISE EXCEPTION 'Escolha um período de até dois anos'; END IF;
 lo:=_from::timestamp AT TIME ZONE 'America/Sao_Paulo'; hi:=(_to+1)::timestamp AT TIME ZONE 'America/Sao_Paulo';
 WITH sales AS (SELECT * FROM public.sale WHERE company_id=_company_id AND closed_at>=lo AND closed_at<hi),
 refunds AS (SELECT * FROM public.sale WHERE company_id=_company_id AND refunded_at>=lo AND refunded_at<hi),
 apts AS (SELECT * FROM public.appointment WHERE company_id=_company_id AND scheduled_at>=lo AND scheduled_at<least(hi,now())),
 earned AS (SELECT i.professional_id,sum(i.comissao_cents)::numeric cents,sum(i.quantidade) quantity,sum(i.preco_cents*i.quantidade)::numeric gross FROM public.sale_item i JOIN sales s ON s.id=i.sale_id GROUP BY i.professional_id),
 adjustments AS (SELECT professional_id,sum(amount_cents) cents FROM public.commission_adjustment WHERE company_id=_company_id AND created_at>=lo AND created_at<hi GROUP BY professional_id),
 paid AS (SELECT professional_id,sum(amount_cents) cents FROM public.commission_payment WHERE company_id=_company_id AND status='paid' AND paid_at>=lo AND paid_at<hi GROUP BY professional_id),
 ranks AS (SELECT p.id pid,p.name,COALESCE(e.gross,0)/100 revenue,COALESCE(e.quantity,0) quantity,
 (COALESCE(e.cents,0)+COALESCE(a.cents,0))/100 commission,COALESCE(pd.cents,0)/100 paid,
 (COALESCE((SELECT sum(i.comissao_cents) FROM public.sale_item i JOIN public.sale ss ON ss.id=i.sale_id WHERE i.professional_id=p.id AND ss.company_id=_company_id AND ss.closed_at<hi),0)
 +COALESCE((SELECT sum(amount_cents) FROM public.commission_adjustment WHERE company_id=_company_id AND professional_id=p.id AND created_at<hi),0)
 -COALESCE((SELECT sum(amount_cents) FROM public.commission_payment WHERE company_id=_company_id AND professional_id=p.id AND status='paid' AND paid_at<hi),0))::numeric/100 balance
 FROM public.professional p LEFT JOIN earned e ON e.professional_id=p.id LEFT JOIN adjustments a ON a.professional_id=p.id LEFT JOIN paid pd ON pd.professional_id=p.id WHERE p.company_id=_company_id),
 months AS (SELECT generate_series(date_trunc('month',_to::timestamp)-interval '5 months',date_trunc('month',_to::timestamp),interval '1 month') m)
 SELECT jsonb_build_object(
 'totalRevenue30',((SELECT COALESCE(sum(total_cents),0) FROM sales)-(SELECT COALESCE(sum(total_cents),0) FROM refunds))::numeric/100,
 'refundTotal',(SELECT COALESCE(sum(total_cents),0)::numeric/100 FROM refunds),
 'grossSales',(SELECT COALESCE(sum(total_cents),0)::numeric/100 FROM sales),
 'saleCount',(SELECT count(*) FROM sales),'ticketMedio',(SELECT COALESCE(avg(total_cents),0)/100 FROM sales),
 'totalAttended',(SELECT count(*) FROM apts WHERE status='concluido'),
 'totalNoShow',(SELECT count(*) FROM apts WHERE status='nao_compareceu'),
 'totalConfirmed',(SELECT count(*) FROM public.appointment WHERE company_id=_company_id AND scheduled_at>=lo AND scheduled_at<hi AND status='confirmado'),
 'noShowRate',(SELECT count(*) FILTER(WHERE status='nao_compareceu')::numeric/NULLIF(count(*) FILTER(WHERE status IN ('concluido','nao_compareceu')),0) FROM apts),
 'byService',COALESCE((SELECT jsonb_agg(x) FROM(SELECT service_name name,count(*) value FROM apts WHERE status='concluido' GROUP BY service_name ORDER BY count(*) DESC LIMIT 6)x),'[]'),
 'byMonth',(SELECT jsonb_agg(jsonb_build_object('month',to_char(m,'MM/YYYY'),
 'revenue',(SELECT COALESCE(sum(amount),0) FROM public.financial_entry WHERE company_id=_company_id AND status='confirmado' AND type='entrada' AND date>=m::date AND date<(m+interval '1 month')::date),
 'expense',(SELECT COALESCE(sum(amount),0) FROM public.financial_entry WHERE company_id=_company_id AND status='confirmado' AND type='saida' AND date>=m::date AND date<(m+interval '1 month')::date)) ORDER BY m) FROM months),
 'noShowByMonth',(SELECT jsonb_agg(jsonb_build_object('month',to_char(m,'MM/YYYY'),'rate',
 (SELECT COALESCE(round(100.0*count(*) FILTER(WHERE status='nao_compareceu')/NULLIF(count(*) FILTER(WHERE status IN ('concluido','nao_compareceu')),0)),0) FROM public.appointment WHERE company_id=_company_id AND scheduled_at>=(m AT TIME ZONE 'America/Sao_Paulo') AND scheduled_at<least((m+interval '1 month') AT TIME ZONE 'America/Sao_Paulo',now()))) ORDER BY m) FROM months),
 'rankFat',COALESCE((SELECT jsonb_agg(jsonb_build_object('pid',pid,'name',name,'value',revenue) ORDER BY revenue DESC) FROM ranks),'[]'),
 'rankCom',COALESCE((SELECT jsonb_agg(jsonb_build_object('pid',pid,'name',name,'value',balance) ORDER BY balance DESC) FROM ranks),'[]'),
 'commissions',COALESCE((SELECT jsonb_agg(r) FROM ranks r),'[]')
 ) INTO result;
 RETURN result;
END $$;

-- [public] FUNCTION: pay_commission_balance(uuid, uuid, text)
CREATE FUNCTION public.pay_commission_balance(_company_id uuid, _professional_id uuid, _method text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE balance bigint; payment_id uuid;
BEGIN
 IF NOT public.can_manage_company(_company_id,ARRAY['owner','admin','financeiro']) OR NOT EXISTS(SELECT 1 FROM public.professional WHERE id=_professional_id AND company_id=_company_id) THEN RAISE EXCEPTION 'Sem permissão'; END IF;
 IF _method NOT IN ('pix','dinheiro','cartao_credito','cartao_debito','outro') THEN RAISE EXCEPTION 'Forma inválida'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('commission:'||_professional_id,0));
 SELECT COALESCE((SELECT sum(i.comissao_cents) FROM public.sale_item i JOIN public.sale s ON s.id=i.sale_id WHERE s.company_id=_company_id AND s.closed_at IS NOT NULL AND i.professional_id=_professional_id),0)
 +COALESCE((SELECT sum(amount_cents) FROM public.commission_adjustment WHERE company_id=_company_id AND professional_id=_professional_id),0)
 -COALESCE((SELECT sum(amount_cents) FROM public.commission_payment WHERE company_id=_company_id AND professional_id=_professional_id AND status='paid'),0) INTO balance;
 IF balance<=0 THEN RAISE EXCEPTION 'Não há saldo de comissão a pagar'; END IF;
 INSERT INTO public.commission_payment(company_id,professional_id,period_start,period_end,amount_cents,status,payment_method,paid_at)
 VALUES(_company_id,_professional_id,date_trunc('month',now() AT TIME ZONE 'America/Sao_Paulo')::date,(now() AT TIME ZONE 'America/Sao_Paulo')::date,balance,'paid',_method,now()) RETURNING id INTO payment_id;
 INSERT INTO public.financial_entry(company_id,type,status,amount,date,description,category)
 VALUES(_company_id,'saida','confirmado',balance::numeric/100,(now() AT TIME ZONE 'America/Sao_Paulo')::date,'Pagamento de comissão','commission:'||payment_id);
 IF _method='dinheiro' THEN
  IF NOT EXISTS(SELECT 1 FROM public.cash_session WHERE company_id=_company_id AND status='open') THEN RAISE EXCEPTION 'Abra o caixa para registrar pagamento em dinheiro'; END IF;
  INSERT INTO public.cash_movement(company_id,cash_session_id,movement_type,payment_method,amount,description)
  SELECT _company_id,id,'saida','dinheiro',balance::numeric/100,'Pagamento de comissão' FROM public.cash_session WHERE company_id=_company_id AND status='open';
 END IF;
 RETURN payment_id;
END $$;

-- [public] FUNCTION: refund_sale(uuid, text, boolean)
CREATE FUNCTION public.refund_sale(_sale_id uuid, _reason text, _restock boolean DEFAULT true) RETURNS public.sale
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE s public.sale; item record; cash_id uuid; cash_cents integer; pts integer;
BEGIN
 SELECT * INTO s FROM public.sale WHERE id=_sale_id FOR UPDATE;
 IF s.id IS NULL OR NOT public.can_manage_company(s.company_id,ARRAY['owner','admin','financeiro']) THEN RAISE EXCEPTION 'Somente a gestão pode estornar'; END IF;
 IF s.refunded_at IS NOT NULL THEN RETURN s; END IF;
 IF s.status<>'fechada' OR length(trim(COALESCE(_reason,'')))<5 THEN RAISE EXCEPTION 'Informe o motivo do estorno de uma comanda fechada'; END IF;
 IF _restock THEN
  FOR item IN SELECT product_id,sum(quantity) quantity FROM public.inventory_movement WHERE company_id=s.company_id AND reference_type='sale' AND reference_id=s.id AND movement_type='saida' GROUP BY product_id ORDER BY product_id LOOP
   UPDATE public.product SET estoque=estoque+item.quantity WHERE id=item.product_id AND estoque IS NOT NULL;
   UPDATE public.inventory_movement SET reference_type='refund',reference_id=s.id,reason='Estorno: '||trim(_reason)
    WHERE id=(SELECT id FROM public.inventory_movement WHERE product_id=item.product_id AND reference_id IS NULL ORDER BY created_at DESC LIMIT 1);
  END LOOP;
 END IF;
 INSERT INTO public.financial_entry(company_id,type,status,amount,date,description,category)
 VALUES(s.company_id,'saida','confirmado',s.total_cents::numeric/100,(now() AT TIME ZONE 'America/Sao_Paulo')::date,'Estorno comanda: '||trim(_reason),'sale_refund:'||s.id);
 SELECT COALESCE(sum(amount_cents),0) INTO cash_cents FROM public.sale_payment WHERE sale_id=s.id AND method='dinheiro';
 IF NOT EXISTS(SELECT 1 FROM public.sale_payment WHERE sale_id=s.id) AND s.forma_pagamento='dinheiro' THEN cash_cents:=s.total_cents; END IF;
 SELECT id INTO cash_id FROM public.cash_session WHERE company_id=s.company_id AND status='open' FOR UPDATE;
 IF cash_cents>0 AND cash_id IS NULL THEN RAISE EXCEPTION 'Abra o caixa para registrar a devolução em dinheiro'; END IF;
 IF cash_cents>0 THEN INSERT INTO public.cash_movement(company_id,cash_session_id,movement_type,payment_method,amount,description)
  VALUES(s.company_id,cash_id,'saida','dinheiro',cash_cents::numeric/100,'Estorno comanda '||s.id); END IF;
 INSERT INTO public.commission_adjustment(company_id,sale_id,professional_id,amount_cents,reason)
  SELECT s.company_id,s.id,professional_id,-sum(comissao_cents),trim(_reason) FROM public.sale_item WHERE sale_id=s.id AND professional_id IS NOT NULL GROUP BY professional_id;
 INSERT INTO public.club_usage(company_id,period_id,sale_id,sale_item_id,quantity,kind)
  SELECT company_id,period_id,sale_id,sale_item_id,-quantity,'reversal' FROM public.club_usage WHERE sale_id=s.id AND kind='use';
 pts:=COALESCE(s.loyalty_credited,0);
 IF pts>0 THEN UPDATE public.customer SET fidelidade_contador=greatest(0,fidelidade_contador-pts) WHERE id=s.customer_id; END IF;
 UPDATE public.sale SET status='cancelada',refunded_at=now(),refunded_by=auth.uid(),refund_reason=trim(_reason) WHERE id=s.id RETURNING * INTO s;
 RETURN s;
END $$;

-- [public] FUNCTION: renew_club_period(uuid, uuid, uuid, date, text, uuid)
CREATE FUNCTION public.renew_club_period(_company_id uuid, _customer_id uuid, _plan_id uuid, _start_date date, _method text, _request_id uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE p public.club_plan; m public.club_member; result uuid; start_at timestamptz; end_at timestamptz;
BEGIN
 IF NOT public.can_manage_company(_company_id,ARRAY['owner','admin','financeiro','recepcao']) THEN RAISE EXCEPTION 'Sem permissão'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('club:'||_company_id::text||':'||_customer_id::text,0));
 SELECT id INTO result FROM public.club_period WHERE request_id=_request_id AND company_id=_company_id;
 IF result IS NOT NULL THEN RETURN result; END IF;
 SELECT * INTO p FROM public.club_plan WHERE id=_plan_id AND company_id=_company_id AND ativo;
 IF p.id IS NULL OR NOT EXISTS(SELECT 1 FROM public.customer WHERE id=_customer_id AND company_id=_company_id) THEN RAISE EXCEPTION 'Cliente ou plano inválido'; END IF;
 IF _method NOT IN ('dinheiro','pix','cartao_credito','cartao_debito','outro') OR _start_date IS NULL THEN RAISE EXCEPTION 'Informe início e pagamento'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(p.eligible_service_ids) s WHERE NOT EXISTS(SELECT 1 FROM public.service WHERE id=s AND company_id=_company_id)) THEN RAISE EXCEPTION 'Serviços do plano inválidos'; END IF;
 start_at:=_start_date::timestamp AT TIME ZONE 'America/Sao_Paulo';
 end_at:=(_start_date+interval '1 month') AT TIME ZONE 'America/Sao_Paulo';
 IF EXISTS(SELECT 1 FROM public.club_period WHERE company_id=_company_id AND customer_id=_customer_id AND tstzrange(starts_at,ends_at,'[)') && tstzrange(start_at,end_at,'[)')) THEN RAISE EXCEPTION 'O cliente já tem um período neste intervalo. Renove a partir do vencimento.'; END IF;
 SELECT * INTO m FROM public.club_member WHERE company_id=_company_id AND customer_id=_customer_id AND club_plan_id=_plan_id ORDER BY created_at LIMIT 1 FOR UPDATE;
 IF m.id IS NULL THEN
  INSERT INTO public.club_member(company_id,customer_id,club_plan_id,status,started_at,current_period_end) VALUES(_company_id,_customer_id,_plan_id,'ativo',start_at,end_at) RETURNING * INTO m;
 ELSE UPDATE public.club_member SET status='ativo',current_period_end=end_at WHERE id=m.id; END IF;
 INSERT INTO public.club_period(company_id,member_id,customer_id,starts_at,ends_at,quota,eligible_service_ids,paid_cents,payment_method,request_id)
 VALUES(_company_id,m.id,_customer_id,start_at,end_at,p.service_quota,p.eligible_service_ids,p.preco_cents,_method,_request_id) RETURNING id INTO result;
 INSERT INTO public.financial_entry(company_id,type,status,amount,date,description,category)
 VALUES(_company_id,'entrada','confirmado',p.preco_cents::numeric/100,(now() AT TIME ZONE 'America/Sao_Paulo')::date,'Mensalidade do clube: '||p.nome,'club:'||result);
 IF _method='dinheiro' THEN
  INSERT INTO public.cash_movement(company_id,cash_session_id,movement_type,payment_method,amount,description)
  SELECT _company_id,id,'entrada','dinheiro',p.preco_cents::numeric/100,'Mensalidade do clube' FROM public.cash_session WHERE company_id=_company_id AND status='open';
 END IF;
 RETURN result;
END $$;

-- [public] FUNCTION: reschedule_whatsapp_appointment(uuid, uuid, text, timestamp with time zone)
CREATE FUNCTION public.reschedule_whatsapp_appointment(_company_id uuid, _appointment_id uuid, _phone text, _scheduled_at timestamp with time zone) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  _appointment public.appointment;
BEGIN
  IF public.canonical_company_phone(_company_id, _phone) IS NULL THEN
    RAISE EXCEPTION 'WhatsApp inválido' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO _appointment
  FROM public.appointment
  WHERE id = _appointment_id
    AND company_id = _company_id
    AND public.canonical_company_phone(_company_id, customer_phone) = public.canonical_company_phone(_company_id, _phone)
    AND scheduled_at >= now()
    AND status IN ('agendado'::appointment_status, 'confirmado'::appointment_status)
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Agendamento não encontrado para este WhatsApp' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.appointment
  SET scheduled_at = _scheduled_at,
      status = 'agendado'::appointment_status,
      source = 'online'::appointment_source,
      confirmed_at = NULL,
      updated_at = now()
  WHERE id = _appointment.id;

  RETURN _appointment.id;
END;
$$;

-- [public] FUNCTION: set_company_billing_status(uuid, public.status_cobranca)
CREATE FUNCTION public.set_company_billing_status(_company_id uuid, _status public.status_cobranca) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  _subscription_status text;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Apenas o SuperAdmin pode alterar a cobrança'; END IF;

  UPDATE public.company SET status_cobranca = _status WHERE id = _company_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Barbearia não encontrada'; END IF;

  _subscription_status := CASE _status
    WHEN 'trial'::public.status_cobranca THEN 'trialing'
    WHEN 'ativo'::public.status_cobranca THEN 'active'
    WHEN 'inadimplente'::public.status_cobranca THEN 'past_due'
    WHEN 'suspenso'::public.status_cobranca THEN 'paused'
    WHEN 'cancelado'::public.status_cobranca THEN 'canceled'
  END;

  UPDATE public.subscription
    SET status = _subscription_status,
        canceled_at = CASE WHEN _subscription_status = 'canceled' THEN now() ELSE NULL END,
        updated_at = now()
    WHERE company_id = _company_id;
END;
$$;

-- [public] FUNCTION: set_superadmin_access(text[])
CREATE FUNCTION public.set_superadmin_access(_emails text[]) RETURNS text[]
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE _normalized text[]; _self text; _promoted text[];
BEGIN
 IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Acesso restrito ao superadmin'; END IF;
 SELECT lower(email) INTO _self FROM auth.users WHERE id=auth.uid();
 SELECT array_agg(DISTINCT lower(trim(e))) INTO _normalized FROM unnest(_emails) e;
 IF cardinality(_normalized) IS NULL OR cardinality(_normalized)>50 OR NOT (_self=ANY(_normalized)) THEN
  RAISE EXCEPTION 'Mantenha seu próprio e-mail na lista para não perder o acesso';
 END IF;
 IF EXISTS (SELECT 1 FROM unnest(_normalized) e WHERE e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') THEN RAISE EXCEPTION 'E-mail inválido'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('superadmin-access',0));
 UPDATE public.app_config SET super_admin_emails=_normalized, updated_at=now();
 IF NOT FOUND THEN INSERT INTO public.app_config(app_name,super_admin_emails) VALUES ('BarbeiroPro',_normalized); END IF;
 DELETE FROM public.user_roles ur USING auth.users u WHERE ur.user_id=u.id AND ur.role='super_admin' AND NOT(lower(u.email)=ANY(_normalized));
 INSERT INTO public.user_roles(user_id,role) SELECT id,'super_admin' FROM auth.users WHERE lower(email)=ANY(_normalized) ON CONFLICT DO NOTHING;
 SELECT array_agg(lower(email)) INTO _promoted FROM auth.users WHERE lower(email)=ANY(_normalized);
 INSERT INTO public.admin_audit_log(action,details) VALUES ('admin_access_updated',jsonb_build_object('authorized_count',cardinality(_normalized)));
 RETURN COALESCE(_promoted,ARRAY[]::text[]);
END; $_$;

-- [public] FUNCTION: snapshot_appointment_services()
CREATE FUNCTION public.snapshot_appointment_services() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE ids uuid[]; row record; snapshots jsonb:='[]'; minutes integer:=0; total numeric:=0; names text:=''; changed boolean;
BEGIN
 changed:=TG_OP='INSERT';
 IF TG_OP='UPDATE' THEN changed:=NEW.service_id IS DISTINCT FROM OLD.service_id OR NEW.service_ids IS DISTINCT FROM OLD.service_ids; END IF;
 IF changed THEN
  ids:=NEW.service_ids;
  IF TG_OP='UPDATE' AND NEW.service_id IS DISTINCT FROM OLD.service_id AND NEW.service_ids IS NOT DISTINCT FROM OLD.service_ids THEN ids:=ARRAY[NEW.service_id]; END IF;
  IF COALESCE(cardinality(ids),0)=0 THEN ids:=ARRAY[NEW.service_id]; END IF;
  IF cardinality(ids)>6 OR cardinality(ids)<>(SELECT count(DISTINCT x) FROM unnest(ids)x) THEN RAISE EXCEPTION 'Escolha entre um e seis serviços diferentes'; END IF;
  FOR row IN SELECT s.* FROM unnest(ids) WITH ORDINALITY i(id,ord) JOIN public.service s ON s.id=i.id AND s.company_id=NEW.company_id AND s.active ORDER BY i.ord LOOP
   snapshots:=snapshots||jsonb_build_array(jsonb_build_object('id',row.id,'name',row.name,'price',row.price,'duration_minutes',row.duration_minutes));
   minutes:=minutes+COALESCE(row.duration_minutes,30);total:=total+row.price;names:=names||CASE WHEN names='' THEN '' ELSE ' + ' END||row.name;
  END LOOP;
  IF jsonb_array_length(snapshots)<>cardinality(ids) THEN RAISE EXCEPTION 'Um dos serviços está indisponível'; END IF;
  NEW.service_ids:=ids;NEW.service_id:=ids[1];NEW.service_snapshot:=snapshots;NEW.duration_minutes:=minutes;NEW.price:=total;NEW.service_name:=names;
 ELSIF TG_OP='UPDATE' THEN
  NEW.duration_minutes:=OLD.duration_minutes;NEW.service_snapshot:=OLD.service_snapshot;
 END IF;
 IF TG_OP='UPDATE' AND NEW.professional_id IS NOT DISTINCT FROM OLD.professional_id AND NOT changed THEN RETURN NEW; END IF;
 FOR row IN SELECT unnest(CASE WHEN cardinality(NEW.service_ids)>0 THEN NEW.service_ids ELSE ARRAY[NEW.service_id] END) id LOOP
  IF EXISTS(SELECT 1 FROM public.professional_service WHERE service_id=row.id) AND NOT EXISTS(SELECT 1 FROM public.professional_service WHERE service_id=row.id AND professional_id=NEW.professional_id) THEN RAISE EXCEPTION 'O profissional não executa todos os serviços escolhidos'; END IF;
 END LOOP;
 RETURN NEW;
END $$;

-- [public] FUNCTION: sync_financial_entry_to_cash()
CREATE FUNCTION public.sync_financial_entry_to_cash() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  _session_id uuid;
BEGIN
  -- O caixa físico recebe somente vendas pagas em dinheiro. Pix, cartão e
  -- lançamentos contábeis continuam no financeiro, sem inflar a gaveta.
  IF NEW.type::text <> 'entrada'
     OR NEW.category NOT LIKE 'sale:%'
     OR lower(COALESCE(NEW.description, '')) <> 'comanda dinheiro' THEN
    RETURN NEW;
  END IF;
  SELECT id INTO _session_id FROM public.cash_session
    WHERE company_id = NEW.company_id AND status = 'open'
    ORDER BY opened_at DESC LIMIT 1;
  IF _session_id IS NOT NULL THEN
    INSERT INTO public.cash_movement (
      company_id, cash_session_id, financial_entry_id, movement_type, amount, description
    ) VALUES (
      NEW.company_id, _session_id, NEW.id,
      'entrada', NEW.amount, NEW.description
    );
    UPDATE public.cash_movement
      SET payment_method = 'dinheiro'
      WHERE financial_entry_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

-- [public] FUNCTION: tick_appointment_reminders()
CREATE FUNCTION public.tick_appointment_reminders() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE app_url text; secret text;
BEGIN
 PERFORM public.enqueue_appointment_reminders();
 SELECT system_settings->>'public_app_url' INTO app_url FROM public.app_config LIMIT 1;
 SELECT secret_value INTO secret FROM public.integration_secret WHERE key='reminder_scheduler_token';
 IF app_url ~ '^https://[^/]+/?$' AND secret IS NOT NULL THEN
  PERFORM net.http_post(url:=rtrim(app_url,'/')||'/api/public/whatsapp/reminders',headers:=jsonb_build_object('Content-Type','application/json','x-cron-token',secret),body:='{}'::jsonb,timeout_milliseconds:=120000);
 END IF;
END $_$;

-- [public] FUNCTION: trial_identity_conflict(text, text, text)
CREATE FUNCTION public.trial_identity_conflict(_email text, _cpf text, _phone text) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM public.trial_identity WHERE lower(email) = lower(_email)) THEN 'email'
    WHEN EXISTS (SELECT 1 FROM public.trial_identity WHERE cpf = _cpf) THEN 'cpf'
    WHEN EXISTS (SELECT 1 FROM public.trial_identity WHERE phone = _phone) THEN 'phone'
    ELSE NULL
  END;
$$;

-- [public] FUNCTION: update_updated_at_column()
CREATE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

-- [public] FUNCTION: upsert_customer_public(uuid, text, text)
CREATE FUNCTION public.upsert_customer_public(_company_id uuid, _name text, _phone text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE _id uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.company c
    WHERE c.id = _company_id
      AND c.slug IS NOT NULL
      AND c.status_cobranca <> 'cancelado'::status_cobranca
  ) THEN
    RAISE EXCEPTION 'Empresa inválida';
  END IF;

  IF _phone IS NULL OR length(trim(_phone)) < 6 THEN
    RAISE EXCEPTION 'Telefone obrigatório';
  END IF;

  SELECT id INTO _id FROM public.customer
   WHERE company_id = _company_id AND phone = _phone
   ORDER BY created_at ASC LIMIT 1;

  IF _id IS NOT NULL THEN
    RETURN _id;
  END IF;

  INSERT INTO public.customer (company_id, name, phone)
  VALUES (_company_id, COALESCE(NULLIF(trim(_name), ''), 'Cliente'), _phone)
  RETURNING id INTO _id;

  RETURN _id;
END $$;

-- [public] FUNCTION: upsert_customer_public_v2(uuid, text, text, text)
CREATE FUNCTION public.upsert_customer_public_v2(_company_id uuid, _name text, _phone text, _email text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE
  _id uuid;
  _phone_digits text;
  _clean_email text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.company c
    WHERE c.id = _company_id
      AND c.slug IS NOT NULL
      AND c.status_cobranca NOT IN (
        'suspenso'::status_cobranca,
        'cancelado'::status_cobranca
      )
  ) THEN
    RAISE EXCEPTION 'Barbearia indisponível' USING ERRCODE = 'P0001';
  END IF;

  _phone_digits := public.canonical_company_phone(_company_id, _phone);
  IF length(_phone_digits) IN (12, 13) AND _phone_digits LIKE '55%' THEN
    _phone_digits := substring(_phone_digits FROM 3);
  END IF;
  IF _phone_digits IS NULL THEN
    RAISE EXCEPTION 'Informe um telefone válido para o país da barbearia' USING ERRCODE = 'P0001';
  END IF;

  _clean_email := NULLIF(lower(trim(COALESCE(_email, ''))), '');
  IF _clean_email IS NOT NULL AND (
    length(_clean_email) > 254 OR _clean_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ) THEN
    RAISE EXCEPTION 'Informe um e-mail válido' USING ERRCODE = 'P0001';
  END IF;

  SELECT id INTO _id
  FROM public.customer
  WHERE company_id = _company_id
    AND public.canonical_company_phone(_company_id, phone) = public.canonical_company_phone(_company_id, _phone)
  ORDER BY created_at
  LIMIT 1;

  IF _id IS NOT NULL THEN
    UPDATE public.customer
    SET name = COALESCE(NULLIF(trim(_name), ''), name),
        email = COALESCE(_clean_email, email)
    WHERE id = _id;
    RETURN _id;
  END IF;

  INSERT INTO public.customer (company_id, name, phone, email)
  VALUES (
    _company_id,
    COALESCE(NULLIF(trim(_name), ''), 'Cliente'),
    trim(_phone),
    _clean_email
  )
  RETURNING id INTO _id;
  RETURN _id;
END;
$_$;

-- [public] FUNCTION: guard_company_currency_change()
CREATE FUNCTION public.guard_company_currency_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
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

-- [public] FUNCTION: has_any_company_access()
CREATE FUNCTION public.has_any_company_access() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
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

-- [public] FUNCTION: canonical_company_phone(uuid, text)
CREATE FUNCTION public.canonical_company_phone(_company_id uuid, _phone text) RETURNS text
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $_$
 SELECT CASE WHEN c.currency = 'EUR' THEN CASE WHEN d ~ '^[29][0-9]{8}$' THEN '351'||d WHEN d ~ '^351[29][0-9]{8}$' THEN d ELSE NULL END ELSE public.canonical_br_phone(d) END
 FROM public.company c CROSS JOIN (SELECT regexp_replace(COALESCE(_phone,''), '\D','','g') d) x WHERE c.id=_company_id;
$_$;

-- [public] CONSTRAINT: product product_pkey
ALTER TABLE ONLY public.product
    ADD CONSTRAINT product_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: appointment_reminder_job appointment_reminder_job_appointment_id_scheduled_at_event__key
ALTER TABLE ONLY public.appointment_reminder_job
    ADD CONSTRAINT appointment_reminder_job_appointment_id_scheduled_at_event__key UNIQUE (appointment_id, scheduled_at, event_key);

-- [public] CONSTRAINT: appointment_reminder_job appointment_reminder_job_pkey
ALTER TABLE ONLY public.appointment_reminder_job
    ADD CONSTRAINT appointment_reminder_job_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: sale sale_pkey
ALTER TABLE ONLY public.sale
    ADD CONSTRAINT sale_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: admin_audit_log admin_audit_log_pkey
ALTER TABLE ONLY public.admin_audit_log
    ADD CONSTRAINT admin_audit_log_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: app_config app_config_pkey
ALTER TABLE ONLY public.app_config
    ADD CONSTRAINT app_config_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: appointment appointment_pkey
ALTER TABLE ONLY public.appointment
    ADD CONSTRAINT appointment_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: automation_health automation_health_pkey
ALTER TABLE ONLY public.automation_health
    ADD CONSTRAINT automation_health_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: billing_event_log billing_event_log_pkey
ALTER TABLE ONLY public.billing_event_log
    ADD CONSTRAINT billing_event_log_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: cash_movement cash_movement_pkey
ALTER TABLE ONLY public.cash_movement
    ADD CONSTRAINT cash_movement_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: cash_session cash_session_pkey
ALTER TABLE ONLY public.cash_session
    ADD CONSTRAINT cash_session_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: club_member club_member_pkey
ALTER TABLE ONLY public.club_member
    ADD CONSTRAINT club_member_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: club_period club_period_pkey
ALTER TABLE ONLY public.club_period
    ADD CONSTRAINT club_period_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: club_period club_period_request_id_key
ALTER TABLE ONLY public.club_period
    ADD CONSTRAINT club_period_request_id_key UNIQUE (request_id);

-- [public] CONSTRAINT: club_plan club_plan_pkey
ALTER TABLE ONLY public.club_plan
    ADD CONSTRAINT club_plan_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: club_usage club_usage_pkey
ALTER TABLE ONLY public.club_usage
    ADD CONSTRAINT club_usage_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: club_usage club_usage_sale_item_id_kind_key
ALTER TABLE ONLY public.club_usage
    ADD CONSTRAINT club_usage_sale_item_id_kind_key UNIQUE (sale_item_id, kind);

-- [public] CONSTRAINT: commission_adjustment commission_adjustment_pkey
ALTER TABLE ONLY public.commission_adjustment
    ADD CONSTRAINT commission_adjustment_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: commission_adjustment commission_adjustment_sale_id_professional_id_key
ALTER TABLE ONLY public.commission_adjustment
    ADD CONSTRAINT commission_adjustment_sale_id_professional_id_key UNIQUE (sale_id, professional_id);

-- [public] CONSTRAINT: commission_payment commission_payment_pkey
ALTER TABLE ONLY public.commission_payment
    ADD CONSTRAINT commission_payment_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: company company_pkey
ALTER TABLE ONLY public.company
    ADD CONSTRAINT company_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: company company_slug_key
ALTER TABLE ONLY public.company
    ADD CONSTRAINT company_slug_key UNIQUE (slug);

-- [public] CONSTRAINT: company_user company_user_company_id_user_id_key
ALTER TABLE ONLY public.company_user
    ADD CONSTRAINT company_user_company_id_user_id_key UNIQUE (company_id, user_id);

-- [public] CONSTRAINT: company_user company_user_convite_token_key
ALTER TABLE ONLY public.company_user
    ADD CONSTRAINT company_user_convite_token_key UNIQUE (convite_token);

-- [public] CONSTRAINT: company_user company_user_pkey
ALTER TABLE ONLY public.company_user
    ADD CONSTRAINT company_user_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: customer customer_pkey
ALTER TABLE ONLY public.customer
    ADD CONSTRAINT customer_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: financial_entry financial_entry_pkey
ALTER TABLE ONLY public.financial_entry
    ADD CONSTRAINT financial_entry_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: integration_secret integration_secret_pkey
ALTER TABLE ONLY public.integration_secret
    ADD CONSTRAINT integration_secret_pkey PRIMARY KEY (key);

-- [public] CONSTRAINT: inventory_movement inventory_movement_pkey
ALTER TABLE ONLY public.inventory_movement
    ADD CONSTRAINT inventory_movement_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: invoice_simulated invoice_simulated_pkey
ALTER TABLE ONLY public.invoice_simulated
    ADD CONSTRAINT invoice_simulated_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: plan plan_pkey
ALTER TABLE ONLY public.plan
    ADD CONSTRAINT plan_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: professional professional_pkey
ALTER TABLE ONLY public.professional
    ADD CONSTRAINT professional_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: professional_service professional_service_pkey
ALTER TABLE ONLY public.professional_service
    ADD CONSTRAINT professional_service_pkey PRIMARY KEY (professional_id, service_id);

-- [public] CONSTRAINT: sale_item sale_item_pkey
ALTER TABLE ONLY public.sale_item
    ADD CONSTRAINT sale_item_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: sale_payment sale_payment_pkey
ALTER TABLE ONLY public.sale_payment
    ADD CONSTRAINT sale_payment_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: schedule_block schedule_block_pkey
ALTER TABLE ONLY public.schedule_block
    ADD CONSTRAINT schedule_block_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: service service_pkey
ALTER TABLE ONLY public.service
    ADD CONSTRAINT service_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: service_category service_category_pkey
ALTER TABLE ONLY public.service_category
    ADD CONSTRAINT service_category_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: subscription subscription_company_id_key
ALTER TABLE ONLY public.subscription
    ADD CONSTRAINT subscription_company_id_key UNIQUE (company_id);

-- [public] CONSTRAINT: subscription subscription_pkey
ALTER TABLE ONLY public.subscription
    ADD CONSTRAINT subscription_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: trial_identity trial_identity_pkey
ALTER TABLE ONLY public.trial_identity
    ADD CONSTRAINT trial_identity_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: user_roles user_roles_pkey
ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: user_roles user_roles_user_id_role_key
ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);

-- [public] CONSTRAINT: waitlist_entry waitlist_entry_pkey
ALTER TABLE ONLY public.waitlist_entry
    ADD CONSTRAINT waitlist_entry_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: whatsapp_ai_settings whatsapp_ai_settings_pkey
ALTER TABLE ONLY public.whatsapp_ai_settings
    ADD CONSTRAINT whatsapp_ai_settings_pkey PRIMARY KEY (company_id);

-- [public] CONSTRAINT: whatsapp_campaign whatsapp_campaign_pkey
ALTER TABLE ONLY public.whatsapp_campaign
    ADD CONSTRAINT whatsapp_campaign_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: whatsapp_conversation whatsapp_conversation_company_id_phone_key
ALTER TABLE ONLY public.whatsapp_conversation
    ADD CONSTRAINT whatsapp_conversation_company_id_phone_key UNIQUE (company_id, phone);

-- [public] CONSTRAINT: whatsapp_conversation whatsapp_conversation_pkey
ALTER TABLE ONLY public.whatsapp_conversation
    ADD CONSTRAINT whatsapp_conversation_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: whatsapp_instance whatsapp_instance_company_id_key
ALTER TABLE ONLY public.whatsapp_instance
    ADD CONSTRAINT whatsapp_instance_company_id_key UNIQUE (company_id);

-- [public] CONSTRAINT: whatsapp_instance whatsapp_instance_instance_name_key
ALTER TABLE ONLY public.whatsapp_instance
    ADD CONSTRAINT whatsapp_instance_instance_name_key UNIQUE (instance_name);

-- [public] CONSTRAINT: whatsapp_instance whatsapp_instance_pkey
ALTER TABLE ONLY public.whatsapp_instance
    ADD CONSTRAINT whatsapp_instance_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: whatsapp_message_log whatsapp_message_log_pkey
ALTER TABLE ONLY public.whatsapp_message_log
    ADD CONSTRAINT whatsapp_message_log_pkey PRIMARY KEY (id);

-- [public] CONSTRAINT: whatsapp_message_template whatsapp_message_template_company_id_event_key_key
ALTER TABLE ONLY public.whatsapp_message_template
    ADD CONSTRAINT whatsapp_message_template_company_id_event_key_key UNIQUE (company_id, event_key);

-- [public] CONSTRAINT: whatsapp_message_template whatsapp_message_template_pkey
ALTER TABLE ONLY public.whatsapp_message_template
    ADD CONSTRAINT whatsapp_message_template_pkey PRIMARY KEY (id);

-- [public] INDEX: idx_product_company_ativo
CREATE INDEX idx_product_company_ativo ON public.product USING btree (company_id, ativo);

-- [public] INDEX: appointment_reminder_job_queue_idx
CREATE INDEX appointment_reminder_job_queue_idx ON public.appointment_reminder_job USING btree (status, next_attempt_at);

-- [public] INDEX: idx_sale_appointment
CREATE INDEX idx_sale_appointment ON public.sale USING btree (appointment_id);

-- [public] INDEX: idx_sale_company_status_created
CREATE INDEX idx_sale_company_status_created ON public.sale USING btree (company_id, status, created_at DESC);

-- [public] INDEX: idx_appointment_confirm_token
CREATE UNIQUE INDEX idx_appointment_confirm_token ON public.appointment USING btree (confirm_token);

-- [public] INDEX: idx_appointment_scheduled
CREATE INDEX idx_appointment_scheduled ON public.appointment USING btree (company_id, scheduled_at);

-- [public] INDEX: idx_cash_movement_session_created
CREATE INDEX idx_cash_movement_session_created ON public.cash_movement USING btree (cash_session_id, created_at DESC);

-- [public] INDEX: idx_cash_session_one_open
CREATE UNIQUE INDEX idx_cash_session_one_open ON public.cash_session USING btree (company_id) WHERE (status = 'open'::text);

-- [public] INDEX: idx_club_member_company_status
CREATE INDEX idx_club_member_company_status ON public.club_member USING btree (company_id, status);

-- [public] INDEX: idx_club_member_customer
CREATE INDEX idx_club_member_customer ON public.club_member USING btree (customer_id);

-- [public] INDEX: club_period_company_id_idx
CREATE INDEX club_period_company_id_idx ON public.club_period USING btree (company_id);

-- [public] INDEX: idx_club_plan_company_ativo
CREATE INDEX idx_club_plan_company_ativo ON public.club_plan USING btree (company_id, ativo);

-- [public] INDEX: club_usage_company_id_idx
CREATE INDEX club_usage_company_id_idx ON public.club_usage USING btree (company_id);

-- [public] INDEX: commission_adjustment_company_id_idx
CREATE INDEX commission_adjustment_company_id_idx ON public.commission_adjustment USING btree (company_id);

-- [public] INDEX: idx_commission_payment_company_period
CREATE INDEX idx_commission_payment_company_period ON public.commission_payment USING btree (company_id, period_end DESC);

-- [public] INDEX: idx_company_slug
CREATE INDEX idx_company_slug ON public.company USING btree (slug);

-- [public] INDEX: idx_company_status
CREATE INDEX idx_company_status ON public.company USING btree (status_cobranca);

-- [public] INDEX: idx_company_user_company
CREATE INDEX idx_company_user_company ON public.company_user USING btree (company_id);

-- [public] INDEX: idx_company_user_user
CREATE INDEX idx_company_user_user ON public.company_user USING btree (user_id);

-- [public] INDEX: idx_customer_whatsapp_opt_in
CREATE INDEX idx_customer_whatsapp_opt_in ON public.customer USING btree (company_id, status) WHERE whatsapp_opt_in;

-- [public] INDEX: idx_inventory_movement_company_created
CREATE INDEX idx_inventory_movement_company_created ON public.inventory_movement USING btree (company_id, created_at DESC);

-- [public] INDEX: idx_inventory_movement_product_created
CREATE INDEX idx_inventory_movement_product_created ON public.inventory_movement USING btree (product_id, created_at DESC);

-- [public] INDEX: idx_invoice_company
CREATE INDEX idx_invoice_company ON public.invoice_simulated USING btree (company_id, reference_month);

-- [public] INDEX: plan_slug_key
CREATE UNIQUE INDEX plan_slug_key ON public.plan USING btree (slug);

-- [public] INDEX: idx_sale_item_company_prof
CREATE INDEX idx_sale_item_company_prof ON public.sale_item USING btree (company_id, professional_id);

-- [public] INDEX: idx_sale_item_sale
CREATE INDEX idx_sale_item_sale ON public.sale_item USING btree (sale_id);

-- [public] INDEX: sale_payment_company_id_idx
CREATE INDEX sale_payment_company_id_idx ON public.sale_payment USING btree (company_id);

-- [public] INDEX: idx_schedule_block_company_start
CREATE INDEX idx_schedule_block_company_start ON public.schedule_block USING btree (company_id, starts_at);

-- [public] INDEX: trial_identity_cpf_uq
CREATE UNIQUE INDEX trial_identity_cpf_uq ON public.trial_identity USING btree (cpf);

-- [public] INDEX: trial_identity_email_uq
CREATE UNIQUE INDEX trial_identity_email_uq ON public.trial_identity USING btree (lower(email));

-- [public] INDEX: trial_identity_phone_uq
CREATE UNIQUE INDEX trial_identity_phone_uq ON public.trial_identity USING btree (phone);

-- [public] INDEX: idx_waitlist_company_status
CREATE INDEX idx_waitlist_company_status ON public.waitlist_entry USING btree (company_id, status, desired_date);

-- [public] INDEX: idx_whatsapp_campaign_company_created
CREATE INDEX idx_whatsapp_campaign_company_created ON public.whatsapp_campaign USING btree (company_id, created_at DESC);

-- [public] INDEX: idx_whatsapp_conversation_company_last
CREATE INDEX idx_whatsapp_conversation_company_last ON public.whatsapp_conversation USING btree (company_id, last_message_at DESC);

-- [public] INDEX: idx_whatsapp_log_campaign
CREATE INDEX idx_whatsapp_log_campaign ON public.whatsapp_message_log USING btree (campaign_id) WHERE (campaign_id IS NOT NULL);

-- [public] INDEX: idx_whatsapp_log_company_external_unique
CREATE UNIQUE INDEX idx_whatsapp_log_company_external_unique ON public.whatsapp_message_log USING btree (company_id, external_id) WHERE (external_id IS NOT NULL);

-- [public] INDEX: idx_whatsapp_message_log_company_created
CREATE INDEX idx_whatsapp_message_log_company_created ON public.whatsapp_message_log USING btree (company_id, created_at DESC);

-- [public] INDEX: idx_whatsapp_message_log_external
CREATE INDEX idx_whatsapp_message_log_external ON public.whatsapp_message_log USING btree (external_id) WHERE (external_id IS NOT NULL);

-- [public] INDEX: idx_whatsapp_template_company
CREATE INDEX idx_whatsapp_template_company ON public.whatsapp_message_template USING btree (company_id, event_key);

-- [public] FK CONSTRAINT: product product_company_id_fkey
ALTER TABLE ONLY public.product
    ADD CONSTRAINT product_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: appointment_reminder_job appointment_reminder_job_appointment_id_fkey
ALTER TABLE ONLY public.appointment_reminder_job
    ADD CONSTRAINT appointment_reminder_job_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.appointment(id);

-- [public] FK CONSTRAINT: appointment_reminder_job appointment_reminder_job_company_id_fkey
ALTER TABLE ONLY public.appointment_reminder_job
    ADD CONSTRAINT appointment_reminder_job_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id);

-- [public] FK CONSTRAINT: sale sale_appointment_id_fkey
ALTER TABLE ONLY public.sale
    ADD CONSTRAINT sale_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.appointment(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: sale sale_company_id_fkey
ALTER TABLE ONLY public.sale
    ADD CONSTRAINT sale_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: sale sale_customer_id_fkey
ALTER TABLE ONLY public.sale
    ADD CONSTRAINT sale_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customer(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: sale sale_professional_id_fkey
ALTER TABLE ONLY public.sale
    ADD CONSTRAINT sale_professional_id_fkey FOREIGN KEY (professional_id) REFERENCES public.professional(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: appointment appointment_company_id_fkey
ALTER TABLE ONLY public.appointment
    ADD CONSTRAINT appointment_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: appointment appointment_customer_id_fkey
ALTER TABLE ONLY public.appointment
    ADD CONSTRAINT appointment_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customer(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: appointment appointment_professional_id_fkey
ALTER TABLE ONLY public.appointment
    ADD CONSTRAINT appointment_professional_id_fkey FOREIGN KEY (professional_id) REFERENCES public.professional(id) ON DELETE RESTRICT;

-- [public] FK CONSTRAINT: appointment appointment_service_id_fkey
ALTER TABLE ONLY public.appointment
    ADD CONSTRAINT appointment_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.service(id) ON DELETE RESTRICT;

-- [public] FK CONSTRAINT: cash_movement cash_movement_cash_session_id_fkey
ALTER TABLE ONLY public.cash_movement
    ADD CONSTRAINT cash_movement_cash_session_id_fkey FOREIGN KEY (cash_session_id) REFERENCES public.cash_session(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: cash_movement cash_movement_company_id_fkey
ALTER TABLE ONLY public.cash_movement
    ADD CONSTRAINT cash_movement_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: cash_movement cash_movement_financial_entry_id_fkey
ALTER TABLE ONLY public.cash_movement
    ADD CONSTRAINT cash_movement_financial_entry_id_fkey FOREIGN KEY (financial_entry_id) REFERENCES public.financial_entry(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: cash_session cash_session_company_id_fkey
ALTER TABLE ONLY public.cash_session
    ADD CONSTRAINT cash_session_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: club_member club_member_club_plan_id_fkey
ALTER TABLE ONLY public.club_member
    ADD CONSTRAINT club_member_club_plan_id_fkey FOREIGN KEY (club_plan_id) REFERENCES public.club_plan(id) ON DELETE RESTRICT;

-- [public] FK CONSTRAINT: club_member club_member_company_id_fkey
ALTER TABLE ONLY public.club_member
    ADD CONSTRAINT club_member_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: club_member club_member_customer_id_fkey
ALTER TABLE ONLY public.club_member
    ADD CONSTRAINT club_member_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customer(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: club_period club_period_company_id_fkey
ALTER TABLE ONLY public.club_period
    ADD CONSTRAINT club_period_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id);

-- [public] FK CONSTRAINT: club_period club_period_customer_id_fkey
ALTER TABLE ONLY public.club_period
    ADD CONSTRAINT club_period_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customer(id);

-- [public] FK CONSTRAINT: club_period club_period_member_id_fkey
ALTER TABLE ONLY public.club_period
    ADD CONSTRAINT club_period_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.club_member(id);

-- [public] FK CONSTRAINT: club_plan club_plan_company_id_fkey
ALTER TABLE ONLY public.club_plan
    ADD CONSTRAINT club_plan_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: club_usage club_usage_company_id_fkey
ALTER TABLE ONLY public.club_usage
    ADD CONSTRAINT club_usage_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id);

-- [public] FK CONSTRAINT: club_usage club_usage_period_id_fkey
ALTER TABLE ONLY public.club_usage
    ADD CONSTRAINT club_usage_period_id_fkey FOREIGN KEY (period_id) REFERENCES public.club_period(id);

-- [public] FK CONSTRAINT: club_usage club_usage_sale_id_fkey
ALTER TABLE ONLY public.club_usage
    ADD CONSTRAINT club_usage_sale_id_fkey FOREIGN KEY (sale_id) REFERENCES public.sale(id);

-- [public] FK CONSTRAINT: club_usage club_usage_sale_item_id_fkey
ALTER TABLE ONLY public.club_usage
    ADD CONSTRAINT club_usage_sale_item_id_fkey FOREIGN KEY (sale_item_id) REFERENCES public.sale_item(id);

-- [public] FK CONSTRAINT: commission_adjustment commission_adjustment_company_id_fkey
ALTER TABLE ONLY public.commission_adjustment
    ADD CONSTRAINT commission_adjustment_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id);

-- [public] FK CONSTRAINT: commission_adjustment commission_adjustment_professional_id_fkey
ALTER TABLE ONLY public.commission_adjustment
    ADD CONSTRAINT commission_adjustment_professional_id_fkey FOREIGN KEY (professional_id) REFERENCES public.professional(id);

-- [public] FK CONSTRAINT: commission_adjustment commission_adjustment_sale_id_fkey
ALTER TABLE ONLY public.commission_adjustment
    ADD CONSTRAINT commission_adjustment_sale_id_fkey FOREIGN KEY (sale_id) REFERENCES public.sale(id);

-- [public] FK CONSTRAINT: commission_payment commission_payment_company_id_fkey
ALTER TABLE ONLY public.commission_payment
    ADD CONSTRAINT commission_payment_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: commission_payment commission_payment_professional_id_fkey
ALTER TABLE ONLY public.commission_payment
    ADD CONSTRAINT commission_payment_professional_id_fkey FOREIGN KEY (professional_id) REFERENCES public.professional(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: company_user company_user_company_id_fkey
ALTER TABLE ONLY public.company_user
    ADD CONSTRAINT company_user_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: customer customer_company_id_fkey
ALTER TABLE ONLY public.customer
    ADD CONSTRAINT customer_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: financial_entry financial_entry_company_id_fkey
ALTER TABLE ONLY public.financial_entry
    ADD CONSTRAINT financial_entry_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: financial_entry financial_entry_reference_appointment_id_fkey
ALTER TABLE ONLY public.financial_entry
    ADD CONSTRAINT financial_entry_reference_appointment_id_fkey FOREIGN KEY (reference_appointment_id) REFERENCES public.appointment(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: inventory_movement inventory_movement_company_id_fkey
ALTER TABLE ONLY public.inventory_movement
    ADD CONSTRAINT inventory_movement_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: inventory_movement inventory_movement_product_id_fkey
ALTER TABLE ONLY public.inventory_movement
    ADD CONSTRAINT inventory_movement_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.product(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: invoice_simulated invoice_simulated_company_id_fkey
ALTER TABLE ONLY public.invoice_simulated
    ADD CONSTRAINT invoice_simulated_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: professional professional_company_id_fkey
ALTER TABLE ONLY public.professional
    ADD CONSTRAINT professional_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: professional_service professional_service_professional_id_fkey
ALTER TABLE ONLY public.professional_service
    ADD CONSTRAINT professional_service_professional_id_fkey FOREIGN KEY (professional_id) REFERENCES public.professional(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: professional_service professional_service_service_id_fkey
ALTER TABLE ONLY public.professional_service
    ADD CONSTRAINT professional_service_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.service(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: sale_item sale_item_club_period_id_fkey
ALTER TABLE ONLY public.sale_item
    ADD CONSTRAINT sale_item_club_period_id_fkey FOREIGN KEY (club_period_id) REFERENCES public.club_period(id);

-- [public] FK CONSTRAINT: sale_item sale_item_company_id_fkey
ALTER TABLE ONLY public.sale_item
    ADD CONSTRAINT sale_item_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: sale_item sale_item_professional_id_fkey
ALTER TABLE ONLY public.sale_item
    ADD CONSTRAINT sale_item_professional_id_fkey FOREIGN KEY (professional_id) REFERENCES public.professional(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: sale_item sale_item_sale_id_fkey
ALTER TABLE ONLY public.sale_item
    ADD CONSTRAINT sale_item_sale_id_fkey FOREIGN KEY (sale_id) REFERENCES public.sale(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: sale_payment sale_payment_company_id_fkey
ALTER TABLE ONLY public.sale_payment
    ADD CONSTRAINT sale_payment_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id);

-- [public] FK CONSTRAINT: sale_payment sale_payment_sale_id_fkey
ALTER TABLE ONLY public.sale_payment
    ADD CONSTRAINT sale_payment_sale_id_fkey FOREIGN KEY (sale_id) REFERENCES public.sale(id);

-- [public] FK CONSTRAINT: schedule_block schedule_block_company_id_fkey
ALTER TABLE ONLY public.schedule_block
    ADD CONSTRAINT schedule_block_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: schedule_block schedule_block_professional_id_fkey
ALTER TABLE ONLY public.schedule_block
    ADD CONSTRAINT schedule_block_professional_id_fkey FOREIGN KEY (professional_id) REFERENCES public.professional(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: service service_category_id_fkey
ALTER TABLE ONLY public.service
    ADD CONSTRAINT service_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.service_category(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: service service_company_id_fkey
ALTER TABLE ONLY public.service
    ADD CONSTRAINT service_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: service_category service_category_company_id_fkey
ALTER TABLE ONLY public.service_category
    ADD CONSTRAINT service_category_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: subscription subscription_company_id_fkey
ALTER TABLE ONLY public.subscription
    ADD CONSTRAINT subscription_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: subscription subscription_plan_id_fkey
ALTER TABLE ONLY public.subscription
    ADD CONSTRAINT subscription_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.plan(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: trial_identity trial_identity_company_id_fkey
ALTER TABLE ONLY public.trial_identity
    ADD CONSTRAINT trial_identity_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: trial_identity trial_identity_user_id_fkey
ALTER TABLE ONLY public.trial_identity
    ADD CONSTRAINT trial_identity_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: waitlist_entry waitlist_entry_company_id_fkey
ALTER TABLE ONLY public.waitlist_entry
    ADD CONSTRAINT waitlist_entry_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: waitlist_entry waitlist_entry_customer_id_fkey
ALTER TABLE ONLY public.waitlist_entry
    ADD CONSTRAINT waitlist_entry_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customer(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: waitlist_entry waitlist_entry_professional_id_fkey
ALTER TABLE ONLY public.waitlist_entry
    ADD CONSTRAINT waitlist_entry_professional_id_fkey FOREIGN KEY (professional_id) REFERENCES public.professional(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: waitlist_entry waitlist_entry_service_id_fkey
ALTER TABLE ONLY public.waitlist_entry
    ADD CONSTRAINT waitlist_entry_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.service(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: whatsapp_ai_settings whatsapp_ai_settings_company_id_fkey
ALTER TABLE ONLY public.whatsapp_ai_settings
    ADD CONSTRAINT whatsapp_ai_settings_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: whatsapp_campaign whatsapp_campaign_company_id_fkey
ALTER TABLE ONLY public.whatsapp_campaign
    ADD CONSTRAINT whatsapp_campaign_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: whatsapp_conversation whatsapp_conversation_company_id_fkey
ALTER TABLE ONLY public.whatsapp_conversation
    ADD CONSTRAINT whatsapp_conversation_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: whatsapp_conversation whatsapp_conversation_instance_id_fkey
ALTER TABLE ONLY public.whatsapp_conversation
    ADD CONSTRAINT whatsapp_conversation_instance_id_fkey FOREIGN KEY (instance_id) REFERENCES public.whatsapp_instance(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: whatsapp_instance whatsapp_instance_company_id_fkey
ALTER TABLE ONLY public.whatsapp_instance
    ADD CONSTRAINT whatsapp_instance_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: whatsapp_message_log whatsapp_message_log_appointment_id_fkey
ALTER TABLE ONLY public.whatsapp_message_log
    ADD CONSTRAINT whatsapp_message_log_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.appointment(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: whatsapp_message_log whatsapp_message_log_campaign_id_fkey
ALTER TABLE ONLY public.whatsapp_message_log
    ADD CONSTRAINT whatsapp_message_log_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.whatsapp_campaign(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: whatsapp_message_log whatsapp_message_log_company_id_fkey
ALTER TABLE ONLY public.whatsapp_message_log
    ADD CONSTRAINT whatsapp_message_log_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] FK CONSTRAINT: whatsapp_message_log whatsapp_message_log_customer_id_fkey
ALTER TABLE ONLY public.whatsapp_message_log
    ADD CONSTRAINT whatsapp_message_log_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customer(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: whatsapp_message_log whatsapp_message_log_instance_id_fkey
ALTER TABLE ONLY public.whatsapp_message_log
    ADD CONSTRAINT whatsapp_message_log_instance_id_fkey FOREIGN KEY (instance_id) REFERENCES public.whatsapp_instance(id) ON DELETE SET NULL;

-- [public] FK CONSTRAINT: whatsapp_message_template whatsapp_message_template_company_id_fkey
ALTER TABLE ONLY public.whatsapp_message_template
    ADD CONSTRAINT whatsapp_message_template_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(id) ON DELETE CASCADE;

-- [public] TRIGGER: product product_stock_audit
CREATE TRIGGER product_stock_audit AFTER UPDATE OF estoque ON public.product FOR EACH ROW EXECUTE FUNCTION public.log_product_stock_change();

-- [public] TRIGGER: product trg_product_updated
CREATE TRIGGER trg_product_updated BEFORE UPDATE ON public.product FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: sale company_reference_guard
CREATE TRIGGER company_reference_guard BEFORE INSERT OR UPDATE ON public.sale FOR EACH ROW EXECUTE FUNCTION public.check_operational_company_references();

-- [public] TRIGGER: sale guard_sale_write
CREATE TRIGGER guard_sale_write BEFORE INSERT OR DELETE OR UPDATE ON public.sale FOR EACH ROW EXECUTE FUNCTION public.guard_sale_write();

-- [public] TRIGGER: sale trg_sale_updated
CREATE TRIGGER trg_sale_updated BEFORE UPDATE ON public.sale FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: app_config trg_app_config_updated
CREATE TRIGGER trg_app_config_updated BEFORE UPDATE ON public.app_config FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: appointment a00_lock_company_agenda
CREATE TRIGGER a00_lock_company_agenda BEFORE INSERT OR UPDATE ON public.appointment FOR EACH ROW EXECUTE FUNCTION public.lock_company_agenda();

-- [public] TRIGGER: appointment a01_appointment_service_snapshot
CREATE TRIGGER a01_appointment_service_snapshot BEFORE INSERT OR UPDATE ON public.appointment FOR EACH ROW EXECUTE FUNCTION public.snapshot_appointment_services();

-- [public] TRIGGER: appointment appointment_professional_schedule_guard
CREATE TRIGGER appointment_professional_schedule_guard BEFORE INSERT OR UPDATE OF scheduled_at, professional_id, service_id, service_ids, status ON public.appointment FOR EACH ROW EXECUTE FUNCTION public.check_professional_schedule_and_service();

-- [public] TRIGGER: appointment appointment_schedule_block
CREATE TRIGGER appointment_schedule_block BEFORE INSERT OR UPDATE OF scheduled_at, professional_id, service_id, service_ids, status ON public.appointment FOR EACH ROW EXECUTE FUNCTION public.check_appointment_schedule_block();

-- [public] TRIGGER: appointment trg_appointment_updated
CREATE TRIGGER trg_appointment_updated BEFORE UPDATE ON public.appointment FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: appointment trg_check_appointment_conflict
CREATE TRIGGER trg_check_appointment_conflict BEFORE INSERT OR UPDATE OF scheduled_at, professional_id, service_id, service_ids, status ON public.appointment FOR EACH ROW EXECUTE FUNCTION public.check_appointment_conflict();

-- [public] TRIGGER: cash_movement company_reference_guard
CREATE TRIGGER company_reference_guard BEFORE INSERT OR UPDATE ON public.cash_movement FOR EACH ROW EXECUTE FUNCTION public.check_operational_company_references();

-- [public] TRIGGER: club_member trg_club_member_updated
CREATE TRIGGER trg_club_member_updated BEFORE UPDATE ON public.club_member FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: club_plan trg_club_plan_updated
CREATE TRIGGER trg_club_plan_updated BEFORE UPDATE ON public.club_plan FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: commission_payment company_reference_guard
CREATE TRIGGER company_reference_guard BEFORE INSERT OR UPDATE ON public.commission_payment FOR EACH ROW EXECUTE FUNCTION public.check_operational_company_references();

-- [public] TRIGGER: company company_billing_audit
CREATE TRIGGER company_billing_audit AFTER UPDATE OF status_cobranca ON public.company FOR EACH ROW EXECUTE FUNCTION public.audit_company_billing();

-- [public] TRIGGER: company guard_company_currency_change
CREATE TRIGGER guard_company_currency_change BEFORE UPDATE OF currency ON public.company FOR EACH ROW EXECUTE FUNCTION public.guard_company_currency_change();

-- [public] TRIGGER: company trg_company_updated
CREATE TRIGGER trg_company_updated BEFORE UPDATE ON public.company FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: company_user trg_company_user_updated
CREATE TRIGGER trg_company_user_updated BEFORE UPDATE ON public.company_user FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: customer trg_customer_updated
CREATE TRIGGER trg_customer_updated BEFORE UPDATE ON public.customer FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: financial_entry financial_entry_cash_sync
CREATE TRIGGER financial_entry_cash_sync AFTER INSERT ON public.financial_entry FOR EACH ROW EXECUTE FUNCTION public.sync_financial_entry_to_cash();

-- [public] TRIGGER: financial_entry trg_financial_entry_updated
CREATE TRIGGER trg_financial_entry_updated BEFORE UPDATE ON public.financial_entry FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: integration_secret integration_secret_updated
CREATE TRIGGER integration_secret_updated BEFORE UPDATE ON public.integration_secret FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: inventory_movement company_reference_guard
CREATE TRIGGER company_reference_guard BEFORE INSERT OR UPDATE ON public.inventory_movement FOR EACH ROW EXECUTE FUNCTION public.check_operational_company_references();

-- [public] TRIGGER: plan trg_plan_updated_at
CREATE TRIGGER trg_plan_updated_at BEFORE UPDATE ON public.plan FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: professional trg_professional_updated
CREATE TRIGGER trg_professional_updated BEFORE UPDATE ON public.professional FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: sale_item company_reference_guard
CREATE TRIGGER company_reference_guard BEFORE INSERT OR UPDATE ON public.sale_item FOR EACH ROW EXECUTE FUNCTION public.check_operational_company_references();

-- [public] TRIGGER: sale_item guard_sale_item_write
CREATE TRIGGER guard_sale_item_write BEFORE INSERT OR DELETE OR UPDATE ON public.sale_item FOR EACH ROW EXECUTE FUNCTION public.guard_sale_write();

-- [public] TRIGGER: schedule_block a00_lock_company_agenda
CREATE TRIGGER a00_lock_company_agenda BEFORE INSERT OR UPDATE ON public.schedule_block FOR EACH ROW EXECUTE FUNCTION public.lock_company_agenda();

-- [public] TRIGGER: schedule_block company_reference_guard
CREATE TRIGGER company_reference_guard BEFORE INSERT OR UPDATE ON public.schedule_block FOR EACH ROW EXECUTE FUNCTION public.check_operational_company_references();

-- [public] TRIGGER: schedule_block schedule_block_appointment_guard
CREATE TRIGGER schedule_block_appointment_guard BEFORE INSERT OR UPDATE OF starts_at, ends_at, professional_id ON public.schedule_block FOR EACH ROW EXECUTE FUNCTION public.check_schedule_block_appointments();

-- [public] TRIGGER: service trg_service_updated
CREATE TRIGGER trg_service_updated BEFORE UPDATE ON public.service FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: service_category trg_service_category_updated
CREATE TRIGGER trg_service_category_updated BEFORE UPDATE ON public.service_category FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: subscription trg_subscription_updated_at
CREATE TRIGGER trg_subscription_updated_at BEFORE UPDATE ON public.subscription FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: waitlist_entry company_reference_guard
CREATE TRIGGER company_reference_guard BEFORE INSERT OR UPDATE ON public.waitlist_entry FOR EACH ROW EXECUTE FUNCTION public.check_operational_company_references();

-- [public] TRIGGER: waitlist_entry waitlist_entry_updated
CREATE TRIGGER waitlist_entry_updated BEFORE UPDATE ON public.waitlist_entry FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: whatsapp_ai_settings whatsapp_ai_settings_updated
CREATE TRIGGER whatsapp_ai_settings_updated BEFORE UPDATE ON public.whatsapp_ai_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: whatsapp_campaign whatsapp_campaign_updated
CREATE TRIGGER whatsapp_campaign_updated BEFORE UPDATE ON public.whatsapp_campaign FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: whatsapp_conversation whatsapp_conversation_updated
CREATE TRIGGER whatsapp_conversation_updated BEFORE UPDATE ON public.whatsapp_conversation FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: whatsapp_instance whatsapp_instance_updated
CREATE TRIGGER whatsapp_instance_updated BEFORE UPDATE ON public.whatsapp_instance FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] TRIGGER: whatsapp_message_template whatsapp_template_updated
CREATE TRIGGER whatsapp_template_updated BEFORE UPDATE ON public.whatsapp_message_template FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- [public] ROW SECURITY: product
ALTER TABLE public.product ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: appointment_reminder_job
ALTER TABLE public.appointment_reminder_job ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: sale
ALTER TABLE public.sale ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: admin_audit_log
ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: app_config
ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: appointment
ALTER TABLE public.appointment ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: automation_health
ALTER TABLE public.automation_health ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: billing_event_log
ALTER TABLE public.billing_event_log ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: cash_movement
ALTER TABLE public.cash_movement ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: cash_session
ALTER TABLE public.cash_session ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: club_member
ALTER TABLE public.club_member ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: club_period
ALTER TABLE public.club_period ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: club_plan
ALTER TABLE public.club_plan ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: club_usage
ALTER TABLE public.club_usage ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: commission_adjustment
ALTER TABLE public.commission_adjustment ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: commission_payment
ALTER TABLE public.commission_payment ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: company
ALTER TABLE public.company ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: company_user
ALTER TABLE public.company_user ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: customer
ALTER TABLE public.customer ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: financial_entry
ALTER TABLE public.financial_entry ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: integration_secret
ALTER TABLE public.integration_secret ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: inventory_movement
ALTER TABLE public.inventory_movement ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: invoice_simulated
ALTER TABLE public.invoice_simulated ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: plan
ALTER TABLE public.plan ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: professional
ALTER TABLE public.professional ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: professional_service
ALTER TABLE public.professional_service ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: sale_item
ALTER TABLE public.sale_item ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: sale_payment
ALTER TABLE public.sale_payment ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: schedule_block
ALTER TABLE public.schedule_block ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: service
ALTER TABLE public.service ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: service_category
ALTER TABLE public.service_category ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: subscription
ALTER TABLE public.subscription ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: trial_identity
ALTER TABLE public.trial_identity ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: user_roles
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: waitlist_entry
ALTER TABLE public.waitlist_entry ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: whatsapp_ai_settings
ALTER TABLE public.whatsapp_ai_settings ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: whatsapp_campaign
ALTER TABLE public.whatsapp_campaign ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: whatsapp_conversation
ALTER TABLE public.whatsapp_conversation ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: whatsapp_instance
ALTER TABLE public.whatsapp_instance ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: whatsapp_message_log
ALTER TABLE public.whatsapp_message_log ENABLE ROW LEVEL SECURITY;

-- [public] ROW SECURITY: whatsapp_message_template
ALTER TABLE public.whatsapp_message_template ENABLE ROW LEVEL SECURITY;

-- [public] POLICY: inventory_movement inventory_movement_company_access
CREATE POLICY inventory_movement_company_access ON public.inventory_movement TO authenticated USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: user_roles super admin manages roles
CREATE POLICY "super admin manages roles" ON public.user_roles USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- [public] POLICY: app_config super admin manages app_config
CREATE POLICY "super admin manages app_config" ON public.app_config USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- [public] POLICY: cash_session cash_session_select
CREATE POLICY cash_session_select ON public.cash_session FOR SELECT TO authenticated USING (public.has_company_access(company_id));

-- [public] POLICY: cash_session cash_session_manage
CREATE POLICY cash_session_manage ON public.cash_session TO authenticated USING (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text, 'recepcao'::text, 'financeiro'::text])) WITH CHECK (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text, 'recepcao'::text, 'financeiro'::text]));

-- [public] POLICY: cash_movement cash_movement_select
CREATE POLICY cash_movement_select ON public.cash_movement FOR SELECT TO authenticated USING (public.has_company_access(company_id));

-- [public] POLICY: cash_movement cash_movement_insert
CREATE POLICY cash_movement_insert ON public.cash_movement FOR INSERT TO authenticated WITH CHECK (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text, 'recepcao'::text, 'financeiro'::text]));

-- [public] POLICY: commission_payment commission_payment_select
CREATE POLICY commission_payment_select ON public.commission_payment FOR SELECT TO authenticated USING (public.has_company_access(company_id));

-- [public] POLICY: user_roles users view own roles
CREATE POLICY "users view own roles" ON public.user_roles FOR SELECT USING (((user_id = auth.uid()) OR public.is_super_admin()));

-- [public] POLICY: company members view their company
CREATE POLICY "members view their company" ON public.company FOR SELECT USING (public.has_company_access(id));

-- [public] POLICY: company authenticated create company
CREATE POLICY "authenticated create company" ON public.company FOR INSERT WITH CHECK (((auth.uid() IS NOT NULL) AND (created_by = auth.uid())));

-- [public] POLICY: service members manage service
CREATE POLICY "members manage service" ON public.service USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: service_category members manage service_category
CREATE POLICY "members manage service_category" ON public.service_category USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: appointment members manage appointment
CREATE POLICY "members manage appointment" ON public.appointment USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: sale sale_company_access_select
CREATE POLICY sale_company_access_select ON public.sale FOR SELECT TO authenticated USING (public.has_company_access(company_id));

-- [public] POLICY: sale sale_company_access_modify
CREATE POLICY sale_company_access_modify ON public.sale TO authenticated USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: product product_company_access_select
CREATE POLICY product_company_access_select ON public.product FOR SELECT TO authenticated USING (public.has_company_access(company_id));

-- [public] POLICY: whatsapp_message_template whatsapp_template_company_access
CREATE POLICY whatsapp_template_company_access ON public.whatsapp_message_template TO authenticated USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: whatsapp_conversation whatsapp_conversation_company_access
CREATE POLICY whatsapp_conversation_company_access ON public.whatsapp_conversation TO authenticated USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: club_period tenant_read
CREATE POLICY tenant_read ON public.club_period FOR SELECT TO authenticated USING (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text, 'recepcao'::text, 'financeiro'::text]));

-- [public] POLICY: plan plan_select_auth
CREATE POLICY plan_select_auth ON public.plan FOR SELECT TO authenticated USING ((ativo = true));

-- [public] POLICY: company_user members view company_user
CREATE POLICY "members view company_user" ON public.company_user FOR SELECT USING (((user_id = auth.uid()) OR public.has_company_access(company_id)));

-- [public] POLICY: company_user members manage company_user
CREATE POLICY "members manage company_user" ON public.company_user USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: customer members manage customer
CREATE POLICY "members manage customer" ON public.customer USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: professional_service members manage prof_service
CREATE POLICY "members manage prof_service" ON public.professional_service USING ((EXISTS ( SELECT 1
   FROM public.professional p
  WHERE ((p.id = professional_service.professional_id) AND public.has_company_access(p.company_id))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM public.professional p
  WHERE ((p.id = professional_service.professional_id) AND public.has_company_access(p.company_id)))));

-- [public] POLICY: product product_company_access_modify
CREATE POLICY product_company_access_modify ON public.product TO authenticated USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: subscription subscription_select
CREATE POLICY subscription_select ON public.subscription FOR SELECT TO authenticated USING ((public.is_super_admin() OR public.has_company_role(company_id, ARRAY['owner'::text, 'admin'::text])));

-- [public] POLICY: club_plan club_plan_company_access_select
CREATE POLICY club_plan_company_access_select ON public.club_plan FOR SELECT TO authenticated USING (public.has_company_access(company_id));

-- [public] POLICY: club_member club_member_company_access_select
CREATE POLICY club_member_company_access_select ON public.club_member FOR SELECT TO authenticated USING (public.has_company_access(company_id));

-- [public] POLICY: whatsapp_message_log whatsapp_log_company_access
CREATE POLICY whatsapp_log_company_access ON public.whatsapp_message_log FOR SELECT TO authenticated USING (public.has_company_access(company_id));

-- [public] POLICY: whatsapp_campaign whatsapp_campaign_company_access
CREATE POLICY whatsapp_campaign_company_access ON public.whatsapp_campaign TO authenticated USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: billing_event_log billing_event_log_select_admin
CREATE POLICY billing_event_log_select_admin ON public.billing_event_log FOR SELECT TO authenticated USING (public.is_super_admin());

-- [public] POLICY: financial_entry members manage financial_entry
CREATE POLICY "members manage financial_entry" ON public.financial_entry USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: professional members manage professional
CREATE POLICY "members manage professional" ON public.professional USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: invoice_simulated members manage invoice_simulated
CREATE POLICY "members manage invoice_simulated" ON public.invoice_simulated USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: subscription subscription_write_admin
CREATE POLICY subscription_write_admin ON public.subscription TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- [public] POLICY: plan plan_write_admin
CREATE POLICY plan_write_admin ON public.plan TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- [public] POLICY: sale_item sale_item_company_access_select
CREATE POLICY sale_item_company_access_select ON public.sale_item FOR SELECT TO authenticated USING (public.has_company_access(company_id));

-- [public] POLICY: sale_item sale_item_company_access_modify
CREATE POLICY sale_item_company_access_modify ON public.sale_item TO authenticated USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: whatsapp_ai_settings whatsapp_ai_settings_company_access
CREATE POLICY whatsapp_ai_settings_company_access ON public.whatsapp_ai_settings TO authenticated USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: plan plan_select_anon
CREATE POLICY plan_select_anon ON public.plan FOR SELECT TO anon USING ((ativo = true));

-- [public] POLICY: trial_identity users see own trial identity
CREATE POLICY "users see own trial identity" ON public.trial_identity FOR SELECT USING (((user_id = auth.uid()) OR public.is_super_admin()));

-- [public] POLICY: sale_payment tenant_read
CREATE POLICY tenant_read ON public.sale_payment FOR SELECT TO authenticated USING (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text, 'recepcao'::text, 'financeiro'::text]));

-- [public] POLICY: schedule_block schedule_block_select
CREATE POLICY schedule_block_select ON public.schedule_block FOR SELECT TO authenticated USING (public.has_company_access(company_id));

-- [public] POLICY: company owners update company
CREATE POLICY "owners update company" ON public.company FOR UPDATE USING (public.has_company_access(id)) WITH CHECK (public.has_company_access(id));

-- [public] POLICY: company super admin delete company
CREATE POLICY "super admin delete company" ON public.company FOR DELETE USING (public.is_super_admin());

-- [public] POLICY: service public reads active services
CREATE POLICY "public reads active services" ON public.service FOR SELECT USING (((active = true) AND (EXISTS ( SELECT 1
   FROM public.company c
  WHERE ((c.id = service.company_id) AND (c.slug IS NOT NULL) AND (c.status_cobranca <> 'cancelado'::public.status_cobranca))))));

-- [public] POLICY: service_category public reads service_category
CREATE POLICY "public reads service_category" ON public.service_category FOR SELECT USING (((active = true) AND (EXISTS ( SELECT 1
   FROM public.company c
  WHERE ((c.id = service_category.company_id) AND (c.slug IS NOT NULL) AND (c.status_cobranca <> 'cancelado'::public.status_cobranca))))));

-- [public] POLICY: professional_service public reads prof_service
CREATE POLICY "public reads prof_service" ON public.professional_service FOR SELECT USING ((EXISTS ( SELECT 1
   FROM (public.professional p
     JOIN public.company c ON ((c.id = p.company_id)))
  WHERE ((p.id = professional_service.professional_id) AND (c.slug IS NOT NULL)))));

-- [public] POLICY: customer public creates customer for booking
CREATE POLICY "public creates customer for booking" ON public.customer FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM public.company c
  WHERE ((c.id = customer.company_id) AND (c.slug IS NOT NULL) AND (c.status_cobranca <> 'cancelado'::public.status_cobranca)))));

-- [storage] POLICY: objects brand_assets_public_read
CREATE POLICY brand_assets_public_read ON storage.objects FOR SELECT USING ((bucket_id = 'brand-assets'::text));

-- [public] POLICY: appointment public creates appointment for booking
CREATE POLICY "public creates appointment for booking" ON public.appointment FOR INSERT WITH CHECK (((source = 'online'::public.appointment_source) AND (EXISTS ( SELECT 1
   FROM public.company c
  WHERE ((c.id = appointment.company_id) AND (c.slug IS NOT NULL) AND (c.status_cobranca <> 'cancelado'::public.status_cobranca))))));

-- [public] POLICY: company public reads company by slug
CREATE POLICY "public reads company by slug" ON public.company FOR SELECT USING (((slug IS NOT NULL) AND (status_cobranca <> 'cancelado'::public.status_cobranca)));

-- [public] POLICY: professional public reads active professionals
CREATE POLICY "public reads active professionals" ON public.professional FOR SELECT USING (((active = true) AND (EXISTS ( SELECT 1
   FROM public.company c
  WHERE ((c.id = professional.company_id) AND (c.slug IS NOT NULL) AND (c.status_cobranca <> 'cancelado'::public.status_cobranca))))));

-- [public] POLICY: club_member club_member_company_access_modify
CREATE POLICY club_member_company_access_modify ON public.club_member TO authenticated USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: club_usage tenant_read
CREATE POLICY tenant_read ON public.club_usage FOR SELECT TO authenticated USING (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text, 'recepcao'::text, 'financeiro'::text]));

-- [public] POLICY: automation_health automation_health_read
CREATE POLICY automation_health_read ON public.automation_health FOR SELECT TO authenticated USING (( SELECT public.has_any_company_access() AS has_any_company_access));

-- [public] POLICY: subscription subscription_update_owner
CREATE POLICY subscription_update_owner ON public.subscription FOR UPDATE TO authenticated USING ((public.is_super_admin() OR public.has_company_role(company_id, ARRAY['owner'::text, 'admin'::text]))) WITH CHECK ((public.is_super_admin() OR public.has_company_role(company_id, ARRAY['owner'::text, 'admin'::text])));

-- [public] POLICY: whatsapp_instance whatsapp_instance_company_access
CREATE POLICY whatsapp_instance_company_access ON public.whatsapp_instance TO authenticated USING (public.has_company_access(company_id)) WITH CHECK (public.has_company_access(company_id));

-- [public] POLICY: commission_adjustment tenant_read
CREATE POLICY tenant_read ON public.commission_adjustment FOR SELECT TO authenticated USING (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text, 'recepcao'::text, 'financeiro'::text]));

-- [public] POLICY: admin_audit_log admin_audit_read
CREATE POLICY admin_audit_read ON public.admin_audit_log FOR SELECT TO authenticated USING (public.is_super_admin());

-- [public] POLICY: club_plan club_plan_company_manage
CREATE POLICY club_plan_company_manage ON public.club_plan TO authenticated USING (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text])) WITH CHECK (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text]));

-- [public] POLICY: waitlist_entry waitlist_entry_manage
CREATE POLICY waitlist_entry_manage ON public.waitlist_entry TO authenticated USING (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text, 'recepcao'::text])) WITH CHECK (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text, 'recepcao'::text]));

-- [public] POLICY: waitlist_entry waitlist_entry_select
CREATE POLICY waitlist_entry_select ON public.waitlist_entry FOR SELECT TO authenticated USING (public.has_company_access(company_id));

-- [public] POLICY: commission_payment commission_payment_manage
CREATE POLICY commission_payment_manage ON public.commission_payment TO authenticated USING (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text, 'financeiro'::text])) WITH CHECK (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text, 'financeiro'::text]));

-- [public] POLICY: appointment_reminder_job reminder_job_read
CREATE POLICY reminder_job_read ON public.appointment_reminder_job FOR SELECT TO authenticated USING (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text, 'recepcao'::text]));

-- [public] POLICY: schedule_block schedule_block_manage
CREATE POLICY schedule_block_manage ON public.schedule_block TO authenticated USING (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text, 'recepcao'::text])) WITH CHECK (public.can_manage_company(company_id, ARRAY['owner'::text, 'admin'::text, 'recepcao'::text]));

-- [storage] POLICY: objects brand_assets_company_delete
CREATE POLICY brand_assets_company_delete ON storage.objects FOR DELETE TO authenticated USING (((bucket_id = 'brand-assets'::text) AND (name ~ '^[0-9a-fA-F-]{36}/'::text) AND public.has_company_access(((storage.foldername(name))[1])::uuid)));

-- [storage] POLICY: objects brand_assets_company_insert
CREATE POLICY brand_assets_company_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'brand-assets'::text) AND (name ~ '^[0-9a-fA-F-]{36}/'::text) AND public.has_company_access(((storage.foldername(name))[1])::uuid)));

-- [storage] POLICY: objects brand_assets_company_update
CREATE POLICY brand_assets_company_update ON storage.objects FOR UPDATE TO authenticated USING (((bucket_id = 'brand-assets'::text) AND (name ~ '^[0-9a-fA-F-]{36}/'::text) AND public.has_company_access(((storage.foldername(name))[1])::uuid)));

-- [public] COMMENT: COLUMN company.currency
COMMENT ON COLUMN public.company.currency IS 'Operational currency BRL or EUR; no exchange-rate conversion; independent of KORTZO subscription billing.';

-- [public] ACL: TABLE product
GRANT ALL ON TABLE public.product TO anon;
GRANT ALL ON TABLE public.product TO authenticated;
GRANT ALL ON TABLE public.product TO service_role;

-- [public] ACL: FUNCTION adjust_product_stock(_product_id uuid, _quantity integer, _movement_type text, _reason text)
REVOKE ALL ON FUNCTION public.adjust_product_stock(_product_id uuid, _quantity integer, _movement_type text, _reason text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.adjust_product_stock(_product_id uuid, _quantity integer, _movement_type text, _reason text) TO anon;
GRANT ALL ON FUNCTION public.adjust_product_stock(_product_id uuid, _quantity integer, _movement_type text, _reason text) TO authenticated;
GRANT ALL ON FUNCTION public.adjust_product_stock(_product_id uuid, _quantity integer, _movement_type text, _reason text) TO service_role;

-- [public] ACL: FUNCTION audit_company_billing()
REVOKE ALL ON FUNCTION public.audit_company_billing() FROM PUBLIC;
GRANT ALL ON FUNCTION public.audit_company_billing() TO anon;
GRANT ALL ON FUNCTION public.audit_company_billing() TO authenticated;
GRANT ALL ON FUNCTION public.audit_company_billing() TO service_role;

-- [public] ACL: FUNCTION can_manage_company(_company_id uuid, _roles text[])
REVOKE ALL ON FUNCTION public.can_manage_company(_company_id uuid, _roles text[]) FROM PUBLIC;
GRANT ALL ON FUNCTION public.can_manage_company(_company_id uuid, _roles text[]) TO anon;
GRANT ALL ON FUNCTION public.can_manage_company(_company_id uuid, _roles text[]) TO authenticated;
GRANT ALL ON FUNCTION public.can_manage_company(_company_id uuid, _roles text[]) TO service_role;

-- [public] ACL: FUNCTION cancel_appointment_by_token(_token text)
REVOKE ALL ON FUNCTION public.cancel_appointment_by_token(_token text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.cancel_appointment_by_token(_token text) TO anon;
GRANT ALL ON FUNCTION public.cancel_appointment_by_token(_token text) TO authenticated;
GRANT ALL ON FUNCTION public.cancel_appointment_by_token(_token text) TO service_role;

-- [public] ACL: FUNCTION canonical_br_phone(_phone text)
GRANT ALL ON FUNCTION public.canonical_br_phone(_phone text) TO anon;
GRANT ALL ON FUNCTION public.canonical_br_phone(_phone text) TO authenticated;
GRANT ALL ON FUNCTION public.canonical_br_phone(_phone text) TO service_role;

-- [public] ACL: FUNCTION canonical_company_phone(_company_id uuid, _phone text)
GRANT ALL ON FUNCTION public.canonical_company_phone(_company_id uuid, _phone text) TO anon;
GRANT ALL ON FUNCTION public.canonical_company_phone(_company_id uuid, _phone text) TO authenticated;
GRANT ALL ON FUNCTION public.canonical_company_phone(_company_id uuid, _phone text) TO service_role;

-- [public] ACL: FUNCTION check_appointment_conflict()
REVOKE ALL ON FUNCTION public.check_appointment_conflict() FROM PUBLIC;
GRANT ALL ON FUNCTION public.check_appointment_conflict() TO service_role;

-- [public] ACL: FUNCTION check_appointment_schedule_block()
GRANT ALL ON FUNCTION public.check_appointment_schedule_block() TO anon;
GRANT ALL ON FUNCTION public.check_appointment_schedule_block() TO authenticated;
GRANT ALL ON FUNCTION public.check_appointment_schedule_block() TO service_role;

-- [public] ACL: FUNCTION check_operational_company_references()
REVOKE ALL ON FUNCTION public.check_operational_company_references() FROM PUBLIC;
GRANT ALL ON FUNCTION public.check_operational_company_references() TO anon;
GRANT ALL ON FUNCTION public.check_operational_company_references() TO authenticated;
GRANT ALL ON FUNCTION public.check_operational_company_references() TO service_role;

-- [public] ACL: FUNCTION check_professional_schedule_and_service()
REVOKE ALL ON FUNCTION public.check_professional_schedule_and_service() FROM PUBLIC;
GRANT ALL ON FUNCTION public.check_professional_schedule_and_service() TO service_role;

-- [public] ACL: FUNCTION check_schedule_block_appointments()
GRANT ALL ON FUNCTION public.check_schedule_block_appointments() TO anon;
GRANT ALL ON FUNCTION public.check_schedule_block_appointments() TO authenticated;
GRANT ALL ON FUNCTION public.check_schedule_block_appointments() TO service_role;

-- [public] ACL: TABLE appointment_reminder_job
GRANT ALL ON TABLE public.appointment_reminder_job TO service_role;
GRANT SELECT ON TABLE public.appointment_reminder_job TO authenticated;

-- [public] ACL: FUNCTION claim_appointment_reminders()
REVOKE ALL ON FUNCTION public.claim_appointment_reminders() FROM PUBLIC;
GRANT ALL ON FUNCTION public.claim_appointment_reminders() TO service_role;

-- [public] ACL: FUNCTION claim_manual_reminder(_appointment_id uuid, _event_key text, _scheduled_at timestamp with time zone)
REVOKE ALL ON FUNCTION public.claim_manual_reminder(_appointment_id uuid, _event_key text, _scheduled_at timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION public.claim_manual_reminder(_appointment_id uuid, _event_key text, _scheduled_at timestamp with time zone) TO service_role;

-- [public] ACL: TABLE sale
GRANT ALL ON TABLE public.sale TO anon;
GRANT ALL ON TABLE public.sale TO authenticated;
GRANT ALL ON TABLE public.sale TO service_role;

-- [public] ACL: FUNCTION close_sale(_sale_id uuid, _forma_pagamento text, _desconto_cents integer)
REVOKE ALL ON FUNCTION public.close_sale(_sale_id uuid, _forma_pagamento text, _desconto_cents integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.close_sale(_sale_id uuid, _forma_pagamento text, _desconto_cents integer) TO anon;
GRANT ALL ON FUNCTION public.close_sale(_sale_id uuid, _forma_pagamento text, _desconto_cents integer) TO authenticated;
GRANT ALL ON FUNCTION public.close_sale(_sale_id uuid, _forma_pagamento text, _desconto_cents integer) TO service_role;

-- [public] ACL: FUNCTION close_sale_core(_sale_id uuid, _forma_pagamento text, _desconto_cents integer)
REVOKE ALL ON FUNCTION public.close_sale_core(_sale_id uuid, _forma_pagamento text, _desconto_cents integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.close_sale_core(_sale_id uuid, _forma_pagamento text, _desconto_cents integer) TO service_role;

-- [public] ACL: FUNCTION close_sale_v2(_sale_id uuid, _payments jsonb, _discount_cents integer)
REVOKE ALL ON FUNCTION public.close_sale_v2(_sale_id uuid, _payments jsonb, _discount_cents integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.close_sale_v2(_sale_id uuid, _payments jsonb, _discount_cents integer) TO anon;
GRANT ALL ON FUNCTION public.close_sale_v2(_sale_id uuid, _payments jsonb, _discount_cents integer) TO authenticated;
GRANT ALL ON FUNCTION public.close_sale_v2(_sale_id uuid, _payments jsonb, _discount_cents integer) TO service_role;

-- [public] ACL: FUNCTION confirm_appointment_by_token(_token text)
REVOKE ALL ON FUNCTION public.confirm_appointment_by_token(_token text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.confirm_appointment_by_token(_token text) TO anon;
GRANT ALL ON FUNCTION public.confirm_appointment_by_token(_token text) TO authenticated;
GRANT ALL ON FUNCTION public.confirm_appointment_by_token(_token text) TO service_role;

-- [public] ACL: FUNCTION create_internal_appointment(_company_id uuid, _customer_id uuid, _professional_id uuid, _service_id uuid, _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone, _notes text)
REVOKE ALL ON FUNCTION public.create_internal_appointment(_company_id uuid, _customer_id uuid, _professional_id uuid, _service_id uuid, _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone, _notes text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.create_internal_appointment(_company_id uuid, _customer_id uuid, _professional_id uuid, _service_id uuid, _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone, _notes text) TO anon;
GRANT ALL ON FUNCTION public.create_internal_appointment(_company_id uuid, _customer_id uuid, _professional_id uuid, _service_id uuid, _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone, _notes text) TO authenticated;
GRANT ALL ON FUNCTION public.create_internal_appointment(_company_id uuid, _customer_id uuid, _professional_id uuid, _service_id uuid, _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone, _notes text) TO service_role;

-- [public] ACL: FUNCTION create_internal_booking_series(_company_id uuid, _customer_id uuid, _professional_id uuid, _service_ids uuid[], _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone, _notes text, _occurrences integer, _interval_weeks integer)
REVOKE ALL ON FUNCTION public.create_internal_booking_series(_company_id uuid, _customer_id uuid, _professional_id uuid, _service_ids uuid[], _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone, _notes text, _occurrences integer, _interval_weeks integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.create_internal_booking_series(_company_id uuid, _customer_id uuid, _professional_id uuid, _service_ids uuid[], _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone, _notes text, _occurrences integer, _interval_weeks integer) TO anon;
GRANT ALL ON FUNCTION public.create_internal_booking_series(_company_id uuid, _customer_id uuid, _professional_id uuid, _service_ids uuid[], _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone, _notes text, _occurrences integer, _interval_weeks integer) TO authenticated;
GRANT ALL ON FUNCTION public.create_internal_booking_series(_company_id uuid, _customer_id uuid, _professional_id uuid, _service_ids uuid[], _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone, _notes text, _occurrences integer, _interval_weeks integer) TO service_role;

-- [public] ACL: FUNCTION create_public_appointment(_company_id uuid, _professional_id uuid, _service_id uuid, _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone)
REVOKE ALL ON FUNCTION public.create_public_appointment(_company_id uuid, _professional_id uuid, _service_id uuid, _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION public.create_public_appointment(_company_id uuid, _professional_id uuid, _service_id uuid, _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone) TO anon;
GRANT ALL ON FUNCTION public.create_public_appointment(_company_id uuid, _professional_id uuid, _service_id uuid, _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone) TO authenticated;
GRANT ALL ON FUNCTION public.create_public_appointment(_company_id uuid, _professional_id uuid, _service_id uuid, _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone) TO service_role;

-- [public] ACL: FUNCTION create_public_booking_bundle(_company_id uuid, _professional_id uuid, _service_ids uuid[], _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone)
REVOKE ALL ON FUNCTION public.create_public_booking_bundle(_company_id uuid, _professional_id uuid, _service_ids uuid[], _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION public.create_public_booking_bundle(_company_id uuid, _professional_id uuid, _service_ids uuid[], _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone) TO anon;
GRANT ALL ON FUNCTION public.create_public_booking_bundle(_company_id uuid, _professional_id uuid, _service_ids uuid[], _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone) TO authenticated;
GRANT ALL ON FUNCTION public.create_public_booking_bundle(_company_id uuid, _professional_id uuid, _service_ids uuid[], _customer_name text, _customer_phone text, _customer_email text, _scheduled_at timestamp with time zone) TO service_role;

-- [public] ACL: FUNCTION current_company_id()
REVOKE ALL ON FUNCTION public.current_company_id() FROM PUBLIC;
GRANT ALL ON FUNCTION public.current_company_id() TO service_role;
GRANT ALL ON FUNCTION public.current_company_id() TO anon;
GRANT ALL ON FUNCTION public.current_company_id() TO authenticated;

-- [public] ACL: FUNCTION enqueue_appointment_reminders()
REVOKE ALL ON FUNCTION public.enqueue_appointment_reminders() FROM PUBLIC;
GRANT ALL ON FUNCTION public.enqueue_appointment_reminders() TO service_role;

-- [public] ACL: FUNCTION get_appointment_by_token(_token text)
REVOKE ALL ON FUNCTION public.get_appointment_by_token(_token text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_appointment_by_token(_token text) TO anon;
GRANT ALL ON FUNCTION public.get_appointment_by_token(_token text) TO authenticated;
GRANT ALL ON FUNCTION public.get_appointment_by_token(_token text) TO service_role;

-- [public] ACL: FUNCTION get_busy_slots(_company_id uuid, _professional_id uuid, _date date)
REVOKE ALL ON FUNCTION public.get_busy_slots(_company_id uuid, _professional_id uuid, _date date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_busy_slots(_company_id uuid, _professional_id uuid, _date date) TO anon;
GRANT ALL ON FUNCTION public.get_busy_slots(_company_id uuid, _professional_id uuid, _date date) TO authenticated;
GRANT ALL ON FUNCTION public.get_busy_slots(_company_id uuid, _professional_id uuid, _date date) TO service_role;

-- [public] ACL: FUNCTION get_busy_slots_v2(_company_id uuid, _professional_id uuid, _date date, _exclude_appointment_id uuid)
REVOKE ALL ON FUNCTION public.get_busy_slots_v2(_company_id uuid, _professional_id uuid, _date date, _exclude_appointment_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_busy_slots_v2(_company_id uuid, _professional_id uuid, _date date, _exclude_appointment_id uuid) TO service_role;

-- [public] ACL: FUNCTION get_whatsapp_future_appointments(_company_id uuid, _phone text)
REVOKE ALL ON FUNCTION public.get_whatsapp_future_appointments(_company_id uuid, _phone text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_whatsapp_future_appointments(_company_id uuid, _phone text) TO service_role;

-- [public] ACL: FUNCTION guard_company_currency_change()
REVOKE ALL ON FUNCTION public.guard_company_currency_change() FROM PUBLIC;
GRANT ALL ON FUNCTION public.guard_company_currency_change() TO service_role;

-- [public] ACL: FUNCTION guard_sale_write()
REVOKE ALL ON FUNCTION public.guard_sale_write() FROM PUBLIC;
GRANT ALL ON FUNCTION public.guard_sale_write() TO anon;
GRANT ALL ON FUNCTION public.guard_sale_write() TO authenticated;
GRANT ALL ON FUNCTION public.guard_sale_write() TO service_role;

-- [public] ACL: FUNCTION handle_new_user()
GRANT ALL ON FUNCTION public.handle_new_user() TO anon;
GRANT ALL ON FUNCTION public.handle_new_user() TO authenticated;
GRANT ALL ON FUNCTION public.handle_new_user() TO service_role;

-- [public] ACL: FUNCTION has_any_company_access()
REVOKE ALL ON FUNCTION public.has_any_company_access() FROM PUBLIC;
GRANT ALL ON FUNCTION public.has_any_company_access() TO authenticated;
GRANT ALL ON FUNCTION public.has_any_company_access() TO service_role;

-- [public] ACL: FUNCTION has_company_access(_company_id uuid)
REVOKE ALL ON FUNCTION public.has_company_access(_company_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.has_company_access(_company_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.has_company_access(_company_id uuid) TO anon;
GRANT ALL ON FUNCTION public.has_company_access(_company_id uuid) TO authenticated;

-- [public] ACL: FUNCTION has_company_role(_company_id uuid, _roles text[])
GRANT ALL ON FUNCTION public.has_company_role(_company_id uuid, _roles text[]) TO anon;
GRANT ALL ON FUNCTION public.has_company_role(_company_id uuid, _roles text[]) TO authenticated;
GRANT ALL ON FUNCTION public.has_company_role(_company_id uuid, _roles text[]) TO service_role;

-- [public] ACL: FUNCTION is_super_admin()
REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC;
GRANT ALL ON FUNCTION public.is_super_admin() TO authenticated;
GRANT ALL ON FUNCTION public.is_super_admin() TO service_role;
GRANT ALL ON FUNCTION public.is_super_admin() TO anon;

-- [public] ACL: FUNCTION lock_company_agenda()
REVOKE ALL ON FUNCTION public.lock_company_agenda() FROM PUBLIC;
GRANT ALL ON FUNCTION public.lock_company_agenda() TO anon;
GRANT ALL ON FUNCTION public.lock_company_agenda() TO authenticated;
GRANT ALL ON FUNCTION public.lock_company_agenda() TO service_role;

-- [public] ACL: FUNCTION log_product_stock_change()
GRANT ALL ON FUNCTION public.log_product_stock_change() TO anon;
GRANT ALL ON FUNCTION public.log_product_stock_change() TO authenticated;
GRANT ALL ON FUNCTION public.log_product_stock_change() TO service_role;

-- [public] ACL: FUNCTION mark_subscription_paid(_subscription_id uuid)
REVOKE ALL ON FUNCTION public.mark_subscription_paid(_subscription_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.mark_subscription_paid(_subscription_id uuid) TO anon;
GRANT ALL ON FUNCTION public.mark_subscription_paid(_subscription_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.mark_subscription_paid(_subscription_id uuid) TO service_role;

-- [public] ACL: FUNCTION operational_report(_company_id uuid, _from date, _to date)
REVOKE ALL ON FUNCTION public.operational_report(_company_id uuid, _from date, _to date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.operational_report(_company_id uuid, _from date, _to date) TO anon;
GRANT ALL ON FUNCTION public.operational_report(_company_id uuid, _from date, _to date) TO authenticated;
GRANT ALL ON FUNCTION public.operational_report(_company_id uuid, _from date, _to date) TO service_role;

-- [public] ACL: FUNCTION pay_commission_balance(_company_id uuid, _professional_id uuid, _method text)
REVOKE ALL ON FUNCTION public.pay_commission_balance(_company_id uuid, _professional_id uuid, _method text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.pay_commission_balance(_company_id uuid, _professional_id uuid, _method text) TO anon;
GRANT ALL ON FUNCTION public.pay_commission_balance(_company_id uuid, _professional_id uuid, _method text) TO authenticated;
GRANT ALL ON FUNCTION public.pay_commission_balance(_company_id uuid, _professional_id uuid, _method text) TO service_role;

-- [public] ACL: FUNCTION refund_sale(_sale_id uuid, _reason text, _restock boolean)
REVOKE ALL ON FUNCTION public.refund_sale(_sale_id uuid, _reason text, _restock boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.refund_sale(_sale_id uuid, _reason text, _restock boolean) TO anon;
GRANT ALL ON FUNCTION public.refund_sale(_sale_id uuid, _reason text, _restock boolean) TO authenticated;
GRANT ALL ON FUNCTION public.refund_sale(_sale_id uuid, _reason text, _restock boolean) TO service_role;

-- [public] ACL: FUNCTION renew_club_period(_company_id uuid, _customer_id uuid, _plan_id uuid, _start_date date, _method text, _request_id uuid)
REVOKE ALL ON FUNCTION public.renew_club_period(_company_id uuid, _customer_id uuid, _plan_id uuid, _start_date date, _method text, _request_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.renew_club_period(_company_id uuid, _customer_id uuid, _plan_id uuid, _start_date date, _method text, _request_id uuid) TO anon;
GRANT ALL ON FUNCTION public.renew_club_period(_company_id uuid, _customer_id uuid, _plan_id uuid, _start_date date, _method text, _request_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.renew_club_period(_company_id uuid, _customer_id uuid, _plan_id uuid, _start_date date, _method text, _request_id uuid) TO service_role;

-- [public] ACL: FUNCTION reschedule_whatsapp_appointment(_company_id uuid, _appointment_id uuid, _phone text, _scheduled_at timestamp with time zone)
REVOKE ALL ON FUNCTION public.reschedule_whatsapp_appointment(_company_id uuid, _appointment_id uuid, _phone text, _scheduled_at timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION public.reschedule_whatsapp_appointment(_company_id uuid, _appointment_id uuid, _phone text, _scheduled_at timestamp with time zone) TO service_role;

-- [public] ACL: FUNCTION set_company_billing_status(_company_id uuid, _status public.status_cobranca)
REVOKE ALL ON FUNCTION public.set_company_billing_status(_company_id uuid, _status public.status_cobranca) FROM PUBLIC;
GRANT ALL ON FUNCTION public.set_company_billing_status(_company_id uuid, _status public.status_cobranca) TO anon;
GRANT ALL ON FUNCTION public.set_company_billing_status(_company_id uuid, _status public.status_cobranca) TO authenticated;
GRANT ALL ON FUNCTION public.set_company_billing_status(_company_id uuid, _status public.status_cobranca) TO service_role;

-- [public] ACL: FUNCTION set_superadmin_access(_emails text[])
REVOKE ALL ON FUNCTION public.set_superadmin_access(_emails text[]) FROM PUBLIC;
GRANT ALL ON FUNCTION public.set_superadmin_access(_emails text[]) TO authenticated;
GRANT ALL ON FUNCTION public.set_superadmin_access(_emails text[]) TO service_role;

-- [public] ACL: FUNCTION snapshot_appointment_services()
REVOKE ALL ON FUNCTION public.snapshot_appointment_services() FROM PUBLIC;
GRANT ALL ON FUNCTION public.snapshot_appointment_services() TO anon;
GRANT ALL ON FUNCTION public.snapshot_appointment_services() TO authenticated;
GRANT ALL ON FUNCTION public.snapshot_appointment_services() TO service_role;

-- [public] ACL: FUNCTION sync_financial_entry_to_cash()
GRANT ALL ON FUNCTION public.sync_financial_entry_to_cash() TO anon;
GRANT ALL ON FUNCTION public.sync_financial_entry_to_cash() TO authenticated;
GRANT ALL ON FUNCTION public.sync_financial_entry_to_cash() TO service_role;

-- [public] ACL: FUNCTION tick_appointment_reminders()
REVOKE ALL ON FUNCTION public.tick_appointment_reminders() FROM PUBLIC;
GRANT ALL ON FUNCTION public.tick_appointment_reminders() TO service_role;

-- [public] ACL: FUNCTION trial_identity_conflict(_email text, _cpf text, _phone text)
REVOKE ALL ON FUNCTION public.trial_identity_conflict(_email text, _cpf text, _phone text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.trial_identity_conflict(_email text, _cpf text, _phone text) TO anon;
GRANT ALL ON FUNCTION public.trial_identity_conflict(_email text, _cpf text, _phone text) TO authenticated;
GRANT ALL ON FUNCTION public.trial_identity_conflict(_email text, _cpf text, _phone text) TO service_role;

-- [public] ACL: FUNCTION update_updated_at_column()
REVOKE ALL ON FUNCTION public.update_updated_at_column() FROM PUBLIC;
GRANT ALL ON FUNCTION public.update_updated_at_column() TO service_role;

-- [public] ACL: FUNCTION upsert_customer_public(_company_id uuid, _name text, _phone text)
REVOKE ALL ON FUNCTION public.upsert_customer_public(_company_id uuid, _name text, _phone text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.upsert_customer_public(_company_id uuid, _name text, _phone text) TO anon;
GRANT ALL ON FUNCTION public.upsert_customer_public(_company_id uuid, _name text, _phone text) TO authenticated;
GRANT ALL ON FUNCTION public.upsert_customer_public(_company_id uuid, _name text, _phone text) TO service_role;

-- [public] ACL: FUNCTION upsert_customer_public_v2(_company_id uuid, _name text, _phone text, _email text)
REVOKE ALL ON FUNCTION public.upsert_customer_public_v2(_company_id uuid, _name text, _phone text, _email text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.upsert_customer_public_v2(_company_id uuid, _name text, _phone text, _email text) TO service_role;

-- [public] ACL: TABLE admin_audit_log
GRANT ALL ON TABLE public.admin_audit_log TO service_role;
GRANT SELECT ON TABLE public.admin_audit_log TO authenticated;

-- [public] ACL: TABLE app_config
GRANT ALL ON TABLE public.app_config TO authenticated;
GRANT ALL ON TABLE public.app_config TO service_role;

-- [public] ACL: TABLE appointment
GRANT ALL ON TABLE public.appointment TO authenticated;
GRANT ALL ON TABLE public.appointment TO service_role;
GRANT INSERT ON TABLE public.appointment TO anon;

-- [public] ACL: TABLE automation_health
GRANT ALL ON TABLE public.automation_health TO service_role;
GRANT SELECT ON TABLE public.automation_health TO authenticated;

-- [public] ACL: TABLE billing_event_log
GRANT ALL ON TABLE public.billing_event_log TO anon;
GRANT ALL ON TABLE public.billing_event_log TO authenticated;
GRANT ALL ON TABLE public.billing_event_log TO service_role;

-- [public] ACL: TABLE cash_movement
GRANT ALL ON TABLE public.cash_movement TO anon;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.cash_movement TO authenticated;
GRANT ALL ON TABLE public.cash_movement TO service_role;

-- [public] ACL: TABLE cash_session
GRANT ALL ON TABLE public.cash_session TO anon;
GRANT ALL ON TABLE public.cash_session TO authenticated;
GRANT ALL ON TABLE public.cash_session TO service_role;

-- [public] ACL: TABLE club_member
GRANT ALL ON TABLE public.club_member TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.club_member TO authenticated;
GRANT ALL ON TABLE public.club_member TO service_role;

-- [public] ACL: TABLE club_period
GRANT ALL ON TABLE public.club_period TO service_role;
GRANT SELECT ON TABLE public.club_period TO authenticated;

-- [public] ACL: TABLE club_plan
GRANT ALL ON TABLE public.club_plan TO anon;
GRANT ALL ON TABLE public.club_plan TO authenticated;
GRANT ALL ON TABLE public.club_plan TO service_role;

-- [public] ACL: TABLE club_usage
GRANT ALL ON TABLE public.club_usage TO service_role;
GRANT SELECT ON TABLE public.club_usage TO authenticated;

-- [public] ACL: TABLE commission_adjustment
GRANT ALL ON TABLE public.commission_adjustment TO service_role;
GRANT SELECT ON TABLE public.commission_adjustment TO authenticated;

-- [public] ACL: TABLE commission_payment
GRANT ALL ON TABLE public.commission_payment TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.commission_payment TO authenticated;
GRANT ALL ON TABLE public.commission_payment TO service_role;

-- [public] ACL: TABLE company
GRANT ALL ON TABLE public.company TO anon;
GRANT ALL ON TABLE public.company TO authenticated;
GRANT ALL ON TABLE public.company TO service_role;

-- [public] ACL: COLUMN company.id
GRANT SELECT(id) ON TABLE public.company TO anon;

-- [public] ACL: COLUMN company.name
GRANT SELECT(name) ON TABLE public.company TO anon;

-- [public] ACL: COLUMN company.nome_fantasia
GRANT SELECT(nome_fantasia) ON TABLE public.company TO anon;

-- [public] ACL: COLUMN company.whatsapp
GRANT SELECT(whatsapp) ON TABLE public.company TO anon;

-- [public] ACL: COLUMN company.logo_url
GRANT SELECT(logo_url) ON TABLE public.company TO anon;

-- [public] ACL: COLUMN company.slug
GRANT SELECT(slug) ON TABLE public.company TO anon;

-- [public] ACL: COLUMN company.endereco
GRANT SELECT(endereco) ON TABLE public.company TO anon;

-- [public] ACL: COLUMN company.business_hours
GRANT SELECT(business_hours) ON TABLE public.company TO anon;

-- [public] ACL: COLUMN company.primary_color
GRANT SELECT(primary_color) ON TABLE public.company TO anon;

-- [public] ACL: TABLE company_user
GRANT ALL ON TABLE public.company_user TO anon;
GRANT ALL ON TABLE public.company_user TO authenticated;
GRANT ALL ON TABLE public.company_user TO service_role;

-- [public] ACL: TABLE customer
GRANT ALL ON TABLE public.customer TO authenticated;
GRANT ALL ON TABLE public.customer TO service_role;
GRANT INSERT ON TABLE public.customer TO anon;

-- [public] ACL: TABLE financial_entry
GRANT ALL ON TABLE public.financial_entry TO anon;
GRANT ALL ON TABLE public.financial_entry TO authenticated;
GRANT ALL ON TABLE public.financial_entry TO service_role;

-- [public] ACL: TABLE integration_secret
GRANT ALL ON TABLE public.integration_secret TO service_role;

-- [public] ACL: TABLE inventory_movement
GRANT ALL ON TABLE public.inventory_movement TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.inventory_movement TO authenticated;
GRANT ALL ON TABLE public.inventory_movement TO service_role;

-- [public] ACL: TABLE invoice_simulated
GRANT ALL ON TABLE public.invoice_simulated TO anon;
GRANT ALL ON TABLE public.invoice_simulated TO authenticated;
GRANT ALL ON TABLE public.invoice_simulated TO service_role;

-- [public] ACL: TABLE plan
GRANT ALL ON TABLE public.plan TO anon;
GRANT ALL ON TABLE public.plan TO authenticated;
GRANT ALL ON TABLE public.plan TO service_role;

-- [public] ACL: TABLE professional
GRANT ALL ON TABLE public.professional TO anon;
GRANT ALL ON TABLE public.professional TO authenticated;
GRANT ALL ON TABLE public.professional TO service_role;

-- [public] ACL: COLUMN professional.id
GRANT SELECT(id) ON TABLE public.professional TO anon;

-- [public] ACL: COLUMN professional.company_id
GRANT SELECT(company_id) ON TABLE public.professional TO anon;

-- [public] ACL: COLUMN professional.name
GRANT SELECT(name) ON TABLE public.professional TO anon;

-- [public] ACL: COLUMN professional.specialty
GRANT SELECT(specialty) ON TABLE public.professional TO anon;

-- [public] ACL: COLUMN professional.photo_url
GRANT SELECT(photo_url) ON TABLE public.professional TO anon;

-- [public] ACL: COLUMN professional.active
GRANT SELECT(active) ON TABLE public.professional TO anon;

-- [public] ACL: TABLE professional_service
GRANT ALL ON TABLE public.professional_service TO anon;
GRANT ALL ON TABLE public.professional_service TO authenticated;
GRANT ALL ON TABLE public.professional_service TO service_role;

-- [public] ACL: TABLE sale_item
GRANT ALL ON TABLE public.sale_item TO anon;
GRANT ALL ON TABLE public.sale_item TO authenticated;
GRANT ALL ON TABLE public.sale_item TO service_role;

-- [public] ACL: TABLE sale_payment
GRANT ALL ON TABLE public.sale_payment TO service_role;
GRANT SELECT ON TABLE public.sale_payment TO authenticated;

-- [public] ACL: TABLE schedule_block
GRANT ALL ON TABLE public.schedule_block TO authenticated;
GRANT ALL ON TABLE public.schedule_block TO service_role;

-- [public] ACL: TABLE service
GRANT ALL ON TABLE public.service TO anon;
GRANT ALL ON TABLE public.service TO authenticated;
GRANT ALL ON TABLE public.service TO service_role;

-- [public] ACL: TABLE service_category
GRANT ALL ON TABLE public.service_category TO anon;
GRANT ALL ON TABLE public.service_category TO authenticated;
GRANT ALL ON TABLE public.service_category TO service_role;

-- [public] ACL: TABLE subscription
GRANT ALL ON TABLE public.subscription TO anon;
GRANT ALL ON TABLE public.subscription TO authenticated;
GRANT ALL ON TABLE public.subscription TO service_role;

-- [public] ACL: TABLE trial_identity
GRANT ALL ON TABLE public.trial_identity TO anon;
GRANT ALL ON TABLE public.trial_identity TO authenticated;
GRANT ALL ON TABLE public.trial_identity TO service_role;

-- [public] ACL: TABLE user_roles
GRANT ALL ON TABLE public.user_roles TO anon;
GRANT ALL ON TABLE public.user_roles TO authenticated;
GRANT ALL ON TABLE public.user_roles TO service_role;

-- [public] ACL: TABLE waitlist_entry
GRANT ALL ON TABLE public.waitlist_entry TO anon;
GRANT ALL ON TABLE public.waitlist_entry TO authenticated;
GRANT ALL ON TABLE public.waitlist_entry TO service_role;

-- [public] ACL: TABLE whatsapp_ai_settings
GRANT ALL ON TABLE public.whatsapp_ai_settings TO anon;
GRANT ALL ON TABLE public.whatsapp_ai_settings TO authenticated;
GRANT ALL ON TABLE public.whatsapp_ai_settings TO service_role;

-- [public] ACL: TABLE whatsapp_campaign
GRANT ALL ON TABLE public.whatsapp_campaign TO anon;
GRANT ALL ON TABLE public.whatsapp_campaign TO authenticated;
GRANT ALL ON TABLE public.whatsapp_campaign TO service_role;

-- [public] ACL: TABLE whatsapp_conversation
GRANT ALL ON TABLE public.whatsapp_conversation TO anon;
GRANT ALL ON TABLE public.whatsapp_conversation TO authenticated;
GRANT ALL ON TABLE public.whatsapp_conversation TO service_role;

-- [public] ACL: TABLE whatsapp_instance
GRANT ALL ON TABLE public.whatsapp_instance TO anon;
GRANT ALL ON TABLE public.whatsapp_instance TO authenticated;
GRANT ALL ON TABLE public.whatsapp_instance TO service_role;

-- [public] ACL: TABLE whatsapp_message_log
GRANT ALL ON TABLE public.whatsapp_message_log TO anon;
GRANT ALL ON TABLE public.whatsapp_message_log TO authenticated;
GRANT ALL ON TABLE public.whatsapp_message_log TO service_role;

-- [public] ACL: TABLE whatsapp_message_template
GRANT ALL ON TABLE public.whatsapp_message_template TO anon;
GRANT ALL ON TABLE public.whatsapp_message_template TO authenticated;
GRANT ALL ON TABLE public.whatsapp_message_template TO service_role;

-- Storage bucket: brand-assets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('brand-assets', 'brand-assets', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Configuracao inicial do app (idempotente)
INSERT INTO public.app_config (app_name, super_admin_emails)
SELECT 'Kortzo', ARRAY[]::text[]
WHERE NOT EXISTS (SELECT 1 FROM public.app_config);
