import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  MIN_PASSWORD_LENGTH,
  friendlyPasswordError,
  validatePasswordChange,
} from "@/lib/password-rules";

const ROLES = ["owner", "admin", "barbeiro", "recepcao", "financeiro"] as const;
type Role = (typeof ROLES)[number];

export function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  let out = "";
  for (let i = 0; i < 12; i++) out += chars[bytes[i] % chars.length];
  return out;
}

async function findUserByEmail(admin: any, email: string): Promise<string | null> {
  let page = 1;
  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(error.message);
    const u = data?.users.find((x: any) => (x.email ?? "").toLowerCase() === email);
    if (u) return u.id;
    if (!data?.users || data.users.length < 200) return null;
    page += 1;
    if (page > 25) return null;
  }
}

// ===== Self-service signup (no email confirmation) =====
const SignUpSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(6).max(72),
  nome: z.string().trim().max(200).optional().default(""),
  terms_accepted: z
    .boolean()
    .refine((v) => v === true, "Você precisa aceitar os Termos de Uso e a Política de Privacidade."),
});

// Limite simples em memória: 5 tentativas / 10 min por email (anti-spam)
const _signupAttempts = new Map<string, number[]>();
function checkSignupRate(email: string) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const list = (_signupAttempts.get(email) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= 5) throw new Error("Muitas tentativas. Aguarde alguns minutos e tente novamente.");
  list.push(now);
  _signupAttempts.set(email, list);
}

export const signUpInterno = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => SignUpSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = data.email.toLowerCase();

    checkSignupRate(email);

    const existing = await findUserByEmail(supabaseAdmin, email);
    if (existing) throw new Error("Já existe uma conta com este email. Entre com sua senha.");

    const acceptedAt = new Date().toISOString();
    const { error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: data.password,
      email_confirm: true,
      user_metadata: {
        nome: data.nome || "",
        terms_accepted_at: acceptedAt,
        privacy_accepted_at: acceptedAt,
        consent_version: "2026-01",
      },
    });
    if (error) {
      console.error("[signUpInterno] createUser error", error);
      throw new Error("Não foi possível criar sua conta. Tente novamente.");
    }
    return { ok: true };
  });

// ===== Self-service: logged-in user changes own password =====
const ChangeMyPasswordSchema = z.object({
  currentPassword: z.string().min(1, "Informe sua senha atual."),
  newPassword: z
    .string()
    .min(
      MIN_PASSWORD_LENGTH,
      `A nova senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`,
    )
    .max(72, "A nova senha pode ter no máximo 72 caracteres."),
});

export const changeMyPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ChangeMyPasswordSchema.parse(input))
  .handler(async ({ data, context }) => {
    const invalid = validatePasswordChange({
      atual: data.currentPassword,
      nova: data.newPassword,
      confirmar: data.newPassword,
    });
    if (invalid) throw new Error(invalid);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: userRes, error: userErr } = await supabaseAdmin.auth.admin.getUserById(
      context.userId,
    );
    const email = userRes?.user?.email?.trim().toLowerCase();
    if (userErr || !email) {
      throw new Error("Não foi possível identificar sua conta. Entre novamente.");
    }

    const url = process.env["SUPABASE_URL"];
    const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !publishableKey) {
      throw new Error("Serviço de autenticação indisponível no momento.");
    }

    const { createClient } = await import("@supabase/supabase-js");
    const verifier = createClient(url, publishableKey, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(
            typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
          );
          if (init?.headers) {
            new Headers(init.headers).forEach((value, key) => headers.set(key, value));
          }
          if (
            (publishableKey.startsWith("sb_publishable_") ||
              publishableKey.startsWith("sb_secret_")) &&
            headers.get("Authorization") === `Bearer ${publishableKey}`
          ) {
            headers.delete("Authorization");
          }
          headers.set("apikey", publishableKey);
          return fetch(input, { ...init, headers });
        },
      },
    });

    const { error: verifyErr } = await verifier.auth.signInWithPassword({
      email,
      password: data.currentPassword,
    });
    if (verifyErr) {
      throw new Error(friendlyPasswordError(verifyErr.message));
    }

    const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(context.userId, {
      password: data.newPassword,
    });
    if (updateErr) {
      throw new Error(friendlyPasswordError(updateErr.message));
    }

    await supabaseAdmin
      .from("company_user")
      .update({ forcar_troca_senha: false })
      .eq("user_id", context.userId);

    return { ok: true, email };
  });

// ===== Master: reset admin (owner) password =====
const ResetAdminSchema = z.object({ company_id: z.string().uuid() });

export const resetAdminPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ResetAdminSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: adminErr } = await context.supabase.rpc("is_super_admin");
    if (adminErr) {
      console.error("[resetAdminPassword] admin check error", adminErr);
      throw new Error("Não foi possível validar sua permissão.");
    }
    if (!isAdmin) throw new Error("Apenas super admin pode resetar senhas.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: owner, error: ownerErr } = await supabaseAdmin
      .from("company_user")
      .select("id, user_id, email")
      .eq("company_id", data.company_id)
      .eq("role", "owner")
      .eq("ativo", true)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (ownerErr) {
      console.error("[resetAdminPassword] owner lookup error", ownerErr);
      throw new Error("Não foi possível localizar o proprietário desta barbearia.");
    }
    if (!owner?.user_id) throw new Error("Owner não encontrado para esta barbearia.");

    const tempPassword = generateTempPassword();
    const { error: upErr } = await supabaseAdmin.auth.admin.updateUserById(owner.user_id, {
      password: tempPassword,
    });
    if (upErr) {
      console.error("[resetAdminPassword] updateUserById error", upErr);
      throw new Error("Não foi possível redefinir a senha. Tente novamente.");
    }

    await supabaseAdmin
      .from("company_user")
      .update({ forcar_troca_senha: true })
      .eq("id", owner.id);

    return { email: owner.email, tempPassword };
  });

// ===== Team management (owner/admin of company OR super admin) =====
async function assertCanManageTeam(context: any, companyId: string) {
  const { data: isAdmin } = await context.supabase.rpc("is_super_admin");
  if (isAdmin) return;
  const { data: ok, error } = await context.supabase.rpc("has_company_role", {
    _company_id: companyId,
    _roles: ["owner", "admin"],
  });
  if (error) throw new Error(error.message);
  if (!ok) throw new Error("Sem permissão para gerenciar a equipe.");
}

const CreateMemberSchema = z.object({
  company_id: z.string().uuid(),
  email: z.string().trim().email().max(255),
  nome: z.string().trim().max(200).optional().default(""),
  role: z.enum(ROLES),
  password: z.string().min(6).max(72).optional(),
  generate_password: z.boolean().optional().default(false),
});

export const createTeamMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateMemberSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCanManageTeam(context, data.company_id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = data.email.toLowerCase();

    const password = data.password && data.password.length >= 6
      ? data.password
      : generateTempPassword();
    const wasGenerated = !data.password || data.password.length < 6 || data.generate_password === true;

    let userId = await findUserByEmail(supabaseAdmin, email);
    let existingAccount = false;
    if (userId) {
      // SEGURANÇA: nunca sobrescrever a senha de uma conta já existente (previne Account Takeover cross-tenant).
      const { data: targetSuperAdmin } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "super_admin")
        .maybeSingle();
      if (targetSuperAdmin) {
        throw new Error("Este e-mail não pode ser vinculado como membro de equipe.");
      }
      existingAccount = true;
    } else {
      const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { nome: data.nome || "" },
      });
      if (error) {
        console.error("[createTeamMember] createUser error", error);
        throw new Error("Não foi possível criar o usuário da equipe.");
      }
      userId = created.user?.id ?? null;
    }
    if (!userId) throw new Error("Falha ao provisionar usuário.");

    // Já é membro?
    const { data: existing } = await supabaseAdmin
      .from("company_user")
      .select("id")
      .eq("company_id", data.company_id)
      .eq("user_id", userId)
      .maybeSingle();

    if (existing) {
      const { error } = await supabaseAdmin
        .from("company_user")
        .update({
          email,
          nome: data.nome || null,
          role: data.role as any,
          ativo: true,
          convite_aceito: true,
          forcar_troca_senha: existingAccount ? false : wasGenerated,
        })
        .eq("id", existing.id);
      if (error) {
        console.error("[createTeamMember] update company_user error", error);
        throw new Error("Não foi possível atualizar o membro da equipe.");
      }
    } else {
      const { error } = await supabaseAdmin.from("company_user").insert({
        company_id: data.company_id,
        user_id: userId,
        email,
        nome: data.nome || null,
        role: data.role as any,
        ativo: true,
        convite_aceito: true,
        forcar_troca_senha: existingAccount ? false : wasGenerated,
      } as any);
      if (error) {
        console.error("[createTeamMember] insert company_user error", error);
        throw new Error("Não foi possível adicionar o membro à equipe.");
      }
    }

    return {
      email,
      password: existingAccount ? "" : password,
      generated: existingAccount ? false : wasGenerated,
      existingAccount,
    };
  });

const UpdateRoleSchema = z.object({
  company_id: z.string().uuid(),
  member_id: z.string().uuid(),
  role: z.enum(ROLES),
});

export const updateTeamMemberRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => UpdateRoleSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCanManageTeam(context, data.company_id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("company_user")
      .update({ role: data.role as any })
      .eq("id", data.member_id)
      .eq("company_id", data.company_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const SetActiveSchema = z.object({
  company_id: z.string().uuid(),
  member_id: z.string().uuid(),
  ativo: z.boolean(),
});

export const setTeamMemberActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SetActiveSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCanManageTeam(context, data.company_id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("company_user")
      .update({ ativo: data.ativo })
      .eq("id", data.member_id)
      .eq("company_id", data.company_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const ResetMemberSchema = z.object({
  company_id: z.string().uuid(),
  member_id: z.string().uuid(),
  password: z.string().min(6).max(72).optional(),
});

export const resetTeamMemberPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ResetMemberSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCanManageTeam(context, data.company_id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: member, error } = await supabaseAdmin
      .from("company_user")
      .select("id, user_id, email")
      .eq("id", data.member_id)
      .eq("company_id", data.company_id)
      .maybeSingle();
    if (error) {
      console.error("[resetTeamMemberPassword] lookup error", error);
      throw new Error("Não foi possível localizar este membro.");
    }
    if (!member?.user_id) throw new Error("Membro sem conta vinculada.");

    // SEGURANÇA: impedir redefinição de senha de super_admin ou usuário vinculado a outra barbearia
    const { data: isTargetSuper } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", member.user_id)
      .eq("role", "super_admin")
      .maybeSingle();
    if (isTargetSuper) {
      throw new Error("Não é permitido redefinir a senha deste usuário por aqui.");
    }
    const { data: otherCompanies } = await supabaseAdmin
      .from("company_user")
      .select("id")
      .eq("user_id", member.user_id)
      .neq("company_id", data.company_id)
      .limit(1);
    if (otherCompanies && otherCompanies.length > 0) {
      throw new Error(
        "Este usuário participa de outra barbearia. Peça que ele utilize 'Esqueci minha senha' na tela de login.",
      );
    }

    const password = data.password && data.password.length >= 6 ? data.password : generateTempPassword();
    const wasGenerated = !data.password || data.password.length < 6;

    const { error: upErr } = await supabaseAdmin.auth.admin.updateUserById(member.user_id, {
      password,
    });
    if (upErr) {
      console.error("[resetTeamMemberPassword] updateUserById error", upErr);
      throw new Error("Não foi possível redefinir a senha. Tente novamente.");
    }

    await supabaseAdmin
      .from("company_user")
      .update({ forcar_troca_senha: wasGenerated })
      .eq("id", member.id);

    return { email: member.email, password, generated: wasGenerated };
  });

const RemoveMemberSchema = z.object({
  company_id: z.string().uuid(),
  member_id: z.string().uuid(),
});

export const removeTeamMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => RemoveMemberSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertCanManageTeam(context, data.company_id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("company_user")
      .delete()
      .eq("id", data.member_id)
      .eq("company_id", data.company_id);
    if (error) {
      console.error("[removeTeamMember] delete error", error);
      throw new Error("Não foi possível remover o membro da equipe.");
    }
    return { ok: true };
  });

// ===== LGPD / RGPD: Self-service account deletion =====
const DeleteAccountSchema = z.object({
  confirmEmail: z.string().trim().email("Informe seu e-mail para confirmar."),
});

export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DeleteAccountSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: userRes, error: userErr } = await supabaseAdmin.auth.admin.getUserById(
      context.userId,
    );
    const currentEmail = userRes?.user?.email?.trim().toLowerCase();
    if (userErr || !currentEmail) {
      throw new Error("Não foi possível validar sua sessão. Entre novamente.");
    }
    if (data.confirmEmail.toLowerCase() !== currentEmail) {
      throw new Error("O e-mail informado não confere com a sua conta.");
    }

    const { data: superRole } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "super_admin")
      .maybeSingle();
    if (superRole) {
      throw new Error("Contas de Super Admin não podem ser encerradas por este botão.");
    }

    // Buscar empresas onde o usuário é owner
    const { data: memberships } = await supabaseAdmin
      .from("company_user")
      .select("company_id, role")
      .eq("user_id", context.userId);

    for (const m of memberships ?? []) {
      if (m.role !== "owner") continue;

      const { count: otherOwners } = await supabaseAdmin
        .from("company_user")
        .select("id", { count: "exact", head: true })
        .eq("company_id", m.company_id)
        .eq("role", "owner")
        .eq("ativo", true)
        .neq("user_id", context.userId);

      if ((otherOwners ?? 0) === 0) {
        // Cancelar assinatura Stripe ativa, se existir
        const stripeKey = process.env["STRIPE_SECRET_KEY"];
        if (stripeKey) {
          const { data: sub } = await supabaseAdmin
            .from("subscription")
            .select("external_id")
            .eq("company_id", m.company_id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          const extId = (sub as any)?.external_id as string | null;
          if (extId && extId.startsWith("sub_")) {
            try {
              await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(extId)}`, {
                method: "DELETE",
                headers: {
                  Authorization: `Bearer ${stripeKey}`,
                },
              });
            } catch (stripeErr) {
              console.error("[deleteMyAccount] stripe cancel error", stripeErr);
            }
          }
        }

        // Anonimizar PII da empresa e encerrar acesso público
        await supabaseAdmin
          .from("company")
          .update({
            name: "Conta encerrada (LGPD)",
            nome_fantasia: "Conta encerrada",
            email_contato: null,
            telefone_comercial: null,
            cpf_responsavel: null,
            cnpj: null,
            nif: null,
            whatsapp: null,
            endereco: null,
            slug: null,
            status_cobranca: "cancelado" as any,
          } as any)
          .eq("id", m.company_id);
      }
    }

    await supabaseAdmin.from("company_user").delete().eq("user_id", context.userId);
    const { error: delErr } = await supabaseAdmin.auth.admin.deleteUser(context.userId);
    if (delErr) {
      console.error("[deleteMyAccount] deleteUser error", delErr);
      throw new Error("Não foi possível encerrar sua conta agora. Tente novamente.");
    }

    return { ok: true };
  });
