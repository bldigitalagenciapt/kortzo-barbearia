export type PlanSlug = 'starter' | 'pro' | 'business';

export type PlanFeatureKey =
  | 'multiprofissional'
  | 'comissoes'
  | 'financeiro'
  | 'relatoriosAvancados'
  | 'fidelidade'
  | 'clubeAssinatura'
  | 'lembretesWhatsapp'
  | 'apiWebhooks';

export type PlanFeatures = Record<PlanFeatureKey, boolean>;

export const PLAN_LABEL: Record<PlanSlug, string> = {
  starter: 'Starter',
  pro: 'Pro',
  business: 'Business',
};

const MATRIX: Record<PlanSlug, PlanFeatures> = {
  starter: {
    multiprofissional: false,
    comissoes: false,
    financeiro: false,
    relatoriosAvancados: false,
    fidelidade: false,
    clubeAssinatura: false,
    lembretesWhatsapp: false,
    apiWebhooks: false,
  },
  pro: {
    multiprofissional: true,
    comissoes: true,
    financeiro: true,
    relatoriosAvancados: true,
    fidelidade: true,
    clubeAssinatura: false,
    lembretesWhatsapp: true,
    apiWebhooks: false,
  },
  business: {
    multiprofissional: true,
    comissoes: true,
    financeiro: true,
    relatoriosAvancados: true,
    fidelidade: true,
    clubeAssinatura: true,
    lembretesWhatsapp: true,
    apiWebhooks: true,
  },
};

export function normalizePlanSlug(slug: string | null | undefined): PlanSlug {
  if (slug === 'premium') return 'business';
  if (slug === 'pro-ia') return 'pro';
  if (slug === 'essencial') return 'starter';
  if (slug === 'pro' || slug === 'business' || slug === 'starter') return slug;
  return 'starter';
}

// The onboarding offers all features during a valid trial. Keep the selected
// paid plan unchanged so that its limits apply once the trial ends.
export function effectivePlanSlug(company: {
  selected_plan_slug?: string | null;
  plano?: string | null;
  status_cobranca?: string | null;
  trial_ate?: string | null;
} | null | undefined, now = Date.now()): PlanSlug {
  const trialEnd = company?.trial_ate ? new Date(company.trial_ate).getTime() : NaN;
  if (company?.status_cobranca === 'trial' && Number.isFinite(trialEnd) && trialEnd > now) {
    return 'business';
  }
  return normalizePlanSlug(company?.selected_plan_slug ?? company?.plano);
}

export function featuresFor(slug: string | null | undefined): PlanFeatures {
  return MATRIX[normalizePlanSlug(slug)];
}

export function featureEnabled(
  slug: string | null | undefined,
  key: PlanFeatureKey,
): boolean {
  return featuresFor(slug)[key];
}
