import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { WebhooksSection } from "./master.configuracoes";
export const Route = createFileRoute("/master/cobranca")({ component: Billing });
function Billing() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Checkouts e eventos"
        description="Conecte a cobrança das assinaturas das barbearias e acompanhe cada confirmação recebida."
      />
      <div className="rounded-xl border border-brand-bronze/30 bg-brand-light p-5 text-sm leading-relaxed text-foreground">
        <strong>Como a cobrança funciona:</strong> o cliente paga no checkout do seu provedor. O
        provedor avisa este sistema por uma URL chamada webhook. Cadastre o link de compra no plano
        e a URL de aviso no provedor. Use o mesmo e-mail do responsável pela barbearia na compra;
        confira o evento e a assinatura depois do teste. Os pagamentos pelos cortes continuam na
        operação de cada barbearia.
      </div>
      <WebhooksSection />
    </div>
  );
}
