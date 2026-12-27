import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { friendlyPasswordError, validatePasswordChange } from "@/lib/password-rules";
import { changeMyPassword } from "@/lib/users.functions";

export const Route = createFileRoute("/trocar-senha")({ component: TrocarPage });

function TrocarPage() {
  const navigate = useNavigate();
  const runChangePassword = useServerFn(changeMyPassword);
  const [atual, setAtual] = useState("");
  const [password, setPassword] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) navigate({ to: "/entrar" });
    });
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const invalido = validatePasswordChange({ atual, nova: password, confirmar });
    if (invalido) {
      setErro(invalido);
      return;
    }

    setLoading(true);
    setErro("");
    try {
      const res = await runChangePassword({
        data: { currentPassword: atual, newPassword: password },
      });
      await supabase.auth.signInWithPassword({ email: res.email, password });
      setLoading(false);
      toast.success("Senha atualizada");
      navigate({ to: "/app/dashboard" });
    } catch (error: unknown) {
      setLoading(false);
      const message = error instanceof Error ? error.message : "Não foi possível atualizar a senha.";
      setErro(friendlyPasswordError(message));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--surface)] px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Troca de senha obrigatória</CardTitle>
          <CardDescription>Defina uma nova senha pessoal antes de continuar.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <Label htmlFor="required-current-password">Senha atual</Label>
              <Input
                id="required-current-password"
                type="password"
                autoComplete="current-password"
                required
                value={atual}
                onChange={(e) => setAtual(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="required-new-password">Nova senha</Label>
              <Input
                id="required-new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="required-confirm-password">Confirmar nova senha</Label>
              <Input
                id="required-confirm-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmar}
                onChange={(e) => setConfirmar(e.target.value)}
              />
            </div>
            {erro && (
              <p role="alert" className="text-sm text-red-600">
                {erro}
              </p>
            )}
            <Button
              className="w-full bg-[var(--brand)] hover:bg-[var(--brand)]/90 text-white"
              disabled={loading}
            >
              {loading ? "Salvando..." : "Salvar"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
