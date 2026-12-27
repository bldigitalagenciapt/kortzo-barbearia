import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/auth/superadmin-client";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/master/auditoria")({ component: Audit });
type Entry = {
  id: string;
  action: string;
  entity_id: string | null;
  actor_id: string | null;
  created_at: string;
  details: Record<string, string | number>;
};
function Audit() {
  const query = useQuery({
    queryKey: ["master-audit"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("admin_audit_log")
        .select("id,action,entity_id,actor_id,details,created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data as unknown as Entry[];
    },
  });
  return (
    <div className="space-y-6">
      <PageHeader
        title="Histórico administrativo"
        description="Últimos 100 registros de alterações de acesso e situação de cobrança, a partir da ativação deste histórico."
        action={
          <Button variant="outline" disabled={query.isFetching} onClick={() => query.refetch()}>
            Atualizar
          </Button>
        }
      />
      <div className="divide-y overflow-hidden rounded-2xl border bg-white">
        {query.isPending ? (
          <p className="p-6">Carregando histórico…</p>
        ) : query.isError ? (
          <p role="alert" className="p-6 text-red-700">
            Não foi possível carregar o histórico. Tente novamente.
          </p>
        ) : !query.data?.length ? (
          <p className="p-6 text-sm text-slate-500">Ainda não há alterações registradas.</p>
        ) : (
          query.data.map((item) => (
            <article key={item.id} className="p-5">
              <div className="flex flex-wrap justify-between gap-2">
                <h2 className="font-semibold">
                  {item.action === "admin_access_updated"
                    ? "Acessos administrativos atualizados"
                    : "Situação de cobrança alterada"}
                </h2>
                <time className="text-sm text-slate-500">
                  {new Date(item.created_at).toLocaleString("pt-BR")}
                </time>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                {item.action === "admin_access_updated"
                  ? `${item.details.authorized_count} e-mail(s) autorizado(s).`
                  : `De ${item.details.before} para ${item.details.after}.`}
              </p>
              <p className="mt-2 break-all text-xs text-slate-400">
                {item.entity_id ? `Barbearia: ${item.entity_id} · ` : ""}
                {item.actor_id ? `Administrador: ${item.actor_id}` : "Origem: automação do sistema"}
              </p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
