import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  LockKeyhole,
  Building2,
  MessageCircle,
  CreditCard,
} from "lucide-react";
import { supabase } from "@/lib/auth/superadmin-client";
import { KortzoBrand } from "@/components/kortzo-brand";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/superadmin")({ ssr: false, component: SuperadminLogin });
function SuperadminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"login" | "forgot" | "recovery">("login");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("recovery");
    });
    if (new URLSearchParams(window.location.search).get("recovery") === "1") setMode("recovery");
    return () => data.subscription.unsubscribe();
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/superadmin?recovery=1`,
        });
        if (error)
          throw new Error("Não foi possível solicitar a recuperação agora. Tente novamente.");
        setNotice(
          "Se houver uma conta para este e-mail, você receberá um link para definir uma nova senha.",
        );
        return;
      }
      if (mode === "recovery") {
        const { data } = await supabase.auth.getSession();
        if (!data.session)
          throw new Error("Este link expirou. Solicite uma nova recuperação de senha.");
        const { error } = await supabase.auth.updateUser({ password });
        if (error)
          throw new Error(
            "Não foi possível salvar a senha. Use ao menos 8 caracteres e tente novamente.",
          );
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error)
          throw new Error("E-mail ou senha inválidos. Confira seus dados e tente novamente.");
      }
      const { data: allowed, error: roleError } = await supabase.rpc("is_super_admin");
      if (roleError) throw new Error("Não foi possível verificar sua permissão. Tente novamente.");
      if (!allowed) {
        await supabase.auth.signOut({ scope: "local" });
        throw new Error(
          "Sua conta não está autorizada a administrar este software. Solicite acesso ao proprietário.",
        );
      }
      window.location.assign("/master/painel");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível entrar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="min-h-screen bg-surface text-foreground lg:grid lg:grid-cols-2">
      <section className="relative flex flex-col justify-between overflow-hidden bg-sidebar-bg p-7 text-sidebar-bg-foreground sm:p-12 lg:p-16">
        <a href="/" className="inline-flex">
          <KortzoBrand tone="dark" size="lg" subtitle="Gestão de Barbearia" />
        </a>
        <div className="relative z-10 py-10 lg:py-20">
          <span className="text-xs font-semibold uppercase tracking-[.22em] text-brand-bronze">
            Central do proprietário
          </span>
          <h1 className="mt-4 max-w-lg text-4xl font-semibold leading-tight tracking-tight lg:text-5xl">
            O seu software.
            <br />
            Sob o seu controle.
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-sidebar-bg-foreground/75">
            Acompanhe suas barbearias, organize suas ofertas e configure a estrutura que sustenta o
            seu negócio.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 text-xs text-sidebar-bg-foreground/85">
            {[
              [Building2, "Assinantes"],
              [CreditCard, "Cobrança"],
              [MessageCircle, "WhatsApp e IA"],
            ].map(([Icon, label]) => {
              const I = Icon as typeof Building2;
              return (
                <span
                  key={String(label)}
                  className="flex items-center gap-2 rounded-full border border-brand-bronze/25 px-3 py-2"
                >
                  <I className="h-4 w-4 text-brand-bronze" />
                  {String(label)}
                </span>
              );
            })}
          </div>
        </div>
        <p className="text-xs leading-relaxed text-sidebar-bg-foreground/50">
          Acesso exclusivo à administração do Kortzo.
        </p>
      </section>
      <section className="flex items-center justify-center p-6 py-12 sm:p-12">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-7 shadow-sm sm:p-10">
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-light text-brand-hover">
            <LockKeyhole />
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">
            {mode === "forgot"
              ? "Recuperar acesso"
              : mode === "recovery"
                ? "Definir nova senha"
                : "Entrar no superadmin"}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {mode === "login"
              ? "Use sua conta de administrador do software."
              : "Recupere o acesso à sua conta com segurança."}
          </p>
          <form onSubmit={submit} className="mt-7 space-y-5">
            {mode !== "recovery" && (
              <div className="space-y-2">
                <Label htmlFor="admin-email">E-mail</Label>
                <Input
                  id="admin-email"
                  type="email"
                  autoComplete="username"
                  required
                  maxLength={255}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@empresa.com"
                  className="h-12"
                />
              </div>
            )}
            {mode !== "forgot" && (
              <div className="space-y-2">
                <Label htmlFor="admin-password">
                  {mode === "recovery" ? "Nova senha" : "Senha"}
                </Label>
                <Input
                  id="admin-password"
                  type="password"
                  autoComplete={mode === "recovery" ? "new-password" : "current-password"}
                  required
                  minLength={mode === "recovery" ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12"
                />
              </div>
            )}
            {error && (
              <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
                {notice}
              </p>
            )}
            <Button
              disabled={busy}
              type="submit"
              className="h-12 w-full bg-brand text-brand-foreground font-semibold hover:bg-brand-hover"
            >
              {busy
                ? "Aguarde…"
                : mode === "forgot"
                  ? "Enviar link de recuperação"
                  : mode === "recovery"
                    ? "Salvar senha e entrar"
                    : "Acessar administração"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </form>
          <button
            type="button"
            className="mt-4 text-sm font-medium text-brand-hover hover:underline"
            onClick={() => {
              setMode(mode === "login" ? "forgot" : "login");
              setError("");
              setNotice("");
            }}
          >
            {mode === "login" ? "Esqueci minha senha" : "Voltar ao login"}
          </button>
          <details className="mt-5 rounded-xl border border-border p-4 text-sm text-muted-foreground">
            <summary className="cursor-pointer font-medium text-foreground">
              Clonou o sistema? Prepare seu primeiro acesso
            </summary>
            <ol className="mt-3 list-decimal space-y-3 pl-4 leading-relaxed">
              <li>
                Na sua cópia,{" "}
                <a href="/entrar?tab=signup" className="text-brand-hover underline">
                  crie sua conta
                </a>{" "}
                com seu e-mail e senha. Você pode voltar para esta tela sem cadastrar uma barbearia.
              </li>
              <li>
                No editor da sua cópia na Lovable, envie o pedido abaixo, substituindo o e-mail. Não
                coloque sua senha no chat.
                <p className="mt-2 rounded-lg bg-muted p-3 text-foreground">
                  Autorize a conta já cadastrada com o e-mail SEU-EMAIL como superadmin somente
                  nesta minha cópia. Mantenha os acessos dos assinantes separados. Não altere o
                  projeto original nem promova automaticamente quem criar uma conta.
                </p>
              </li>
              <li>
                Depois da confirmação, entre aqui com sua conta e siga o Guia de implantação.
                Configure seus próprios links de checkout, domínio e provedores.
              </li>
            </ol>
          </details>
          <div className="mt-7 border-t border-border pt-5 text-sm text-muted-foreground">
            É dono de barbearia?{" "}
            <a href="/entrar?tab=signin" className="font-medium text-brand-hover hover:underline">
              Acesse o painel da barbearia
            </a>
            .
          </div>
        </div>
      </section>
    </main>
  );
}
