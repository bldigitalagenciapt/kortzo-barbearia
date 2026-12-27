import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { supabase as superadmin } from "@/lib/auth/superadmin-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import {
  MIN_PASSWORD_LENGTH,
  friendlyPasswordError,
  validatePasswordChange,
} from "@/lib/password-rules";
import { changeMyPassword } from "@/lib/users.functions";

export function ChangePasswordCard({
  title = "Alterar senha",
  description = "Troque a senha que você usa para entrar. A alteração vale na hora, em todos os dispositivos.",
}: {
  title?: string;
  description?: string;
}) {
  const runChangePassword = useServerFn(changeMyPassword);
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErro("");

    const invalido = validatePasswordChange({ atual, nova, confirmar });
    if (invalido) {
      setErro(invalido);
      return;
    }

    setLoading(true);
    try {
      const res = await runChangePassword({
        data: { currentPassword: atual, newPassword: nova },
      });

      // Renova a sessão no cliente do painel atual para evitar expiração do token antigo.
      const activeClient = /^\/(master|superadmin)(\/|$)/.test(window.location.pathname)
        ? superadmin
        : supabase;
      await activeClient.auth.signInWithPassword({ email: res.email, password: nova });

      setAtual("");
      setNova("");
      setConfirmar("");
      setLoading(false);
      toast.success("Senha alterada com sucesso");
    } catch (error: unknown) {
      setLoading(false);
      const message = error instanceof Error ? error.message : "Não foi possível alterar a senha.";
      setErro(friendlyPasswordError(message));
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="w-4 h-4 text-[var(--brand)]" />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4 max-w-md">
          <div>
            <Label htmlFor="cp-current">Senha atual</Label>
            <Input
              id="cp-current"
              type="password"
              autoComplete="current-password"
              required
              value={atual}
              onChange={(e) => setAtual(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="cp-new">Nova senha</Label>
            <Input
              id="cp-new"
              type="password"
              autoComplete="new-password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              value={nova}
              onChange={(e) => setNova(e.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Mínimo de {MIN_PASSWORD_LENGTH} caracteres. Evite senhas usadas em outros sites.
            </p>
          </div>
          <div>
            <Label htmlFor="cp-confirm">Confirmar nova senha</Label>
            <Input
              id="cp-confirm"
              type="password"
              autoComplete="new-password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              value={confirmar}
              onChange={(e) => setConfirmar(e.target.value)}
            />
          </div>

          {erro && (
            <p role="alert" className="text-sm text-red-600">
              {erro}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <Button
              type="submit"
              disabled={loading}
              className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
            >
              {loading ? "Salvando..." : "Salvar nova senha"}
            </Button>
            <Link to="/esqueci-senha" className="text-sm text-[var(--brand)] hover:underline">
              Esqueci minha senha
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
