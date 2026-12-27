import { AutomationHealth } from "@/components/master/automation-health";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { WhatsAppProviderSection, WhatsAppAiProviderSection } from "./master.configuracoes";
export const Route = createFileRoute("/master/conexoes")({ component: Connections });
function Connections() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="WhatsApp e inteligência artificial"
        description="Configure os provedores do seu software. Cada barbearia mantém seu próprio número e sua agenda."
      />
      <div className="grid gap-3 md:grid-cols-3">
        {[
          [
            "1. Você configura",
            "Cadastre sua Evolution API e, se desejar atendimento por IA, a sua chave e o modelo de inteligência artificial.",
          ],
          [
            "2. A barbearia conecta",
            "No painel dela, em WhatsApp, o proprietário conecta seu próprio número pelo QR Code e personaliza as mensagens.",
          ],
          [
            "3. Você valida",
            "Teste conexão e modelo abaixo. Depois, faça um agendamento real de teste pelo WhatsApp e confira a agenda.",
          ],
        ].map(([title, text]) => (
          <div key={title} className="rounded-2xl border bg-white p-5">
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">{text}</p>
          </div>
        ))}
      </div>
      <AutomationHealth />
      <WhatsAppProviderSection />
      <WhatsAppAiProviderSection />
    </div>
  );
}
