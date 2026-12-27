import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/page-header";
import { getWhatsAppProviderConfig } from "@/lib/whatsapp.functions";
import { getWhatsAppAiProviderConfig } from "@/lib/whatsapp-ai.functions";
import { CheckCircle2, Circle, ArrowUpRight } from "lucide-react";
export const Route = createFileRoute("/master/implantacao")({ component: SetupGuide });
function SetupGuide() {
  const getWhatsApp = useServerFn(getWhatsAppProviderConfig);
  const getAI = useServerFn(getWhatsAppAiProviderConfig);
  const wa = useQuery({ queryKey: ["whatsapp-provider-config"], queryFn: () => getWhatsApp() });
  const ai = useQuery({ queryKey: ["whatsapp-ai-provider-config"], queryFn: () => getAI() });
  const steps = [
    {
      title: "Sua marca e seus acessos",
      to: "/master/configuracoes",
      text: "Defina nome e cor do software. Autorize apenas os e-mails de quem vai administrá-lo. Para uma transformação visual completa, personalize sua cópia pela Lovable.",
    },
    {
      title: "Seus planos e links de compra",
      to: "/master/planos",
      text: "Revise preços, limites, benefícios e o link de checkout de cada oferta. Abra o link publicado e confira o valor antes de divulgar.",
    },
    {
      title: "Recebimento e liberação da assinatura",
      to: "/master/cobranca",
      text: "Copie a URL do seu provedor, configure os eventos de pagamento e cancelamento, faça uma compra teste e confira o evento processado e o acesso liberado.",
    },
    {
      title: "Seu provedor de WhatsApp",
      to: "/master/conexoes",
      text: "Informe URL e chave da Evolution API. Salve e teste a conexão. A barbearia conectará o próprio número por QR Code no painel dela.",
    },
    {
      title: "Atendimento com inteligência artificial",
      to: "/master/conexoes",
      text: "Informe sua chave, endereço do provedor e modelo. Salve e use o teste. Em seguida, a barbearia ativa o atendimento, cadastra serviços, barbeiros e horários. A IA consulta esses cadastros a cada atendimento.",
    },
    {
      title: "Sua primeira barbearia de teste",
      to: "/master/novaBarbearia",
      text: "Crie uma conta de teste com um e-mail novo. Entre pelo painel da barbearia, cadastre serviços e profissionais, ajuste horários, faça uma reserva e confira comanda e financeiro.",
    },
    {
      title: "Publicação e teste final",
      to: "/master/listaBarbearias",
      text: "Na Lovable, publique sua cópia e configure seu domínio. Teste no celular: link de agendamento, confirmação, reagendamento e WhatsApp. Confira também que o assinante não consegue acessar o superadmin.",
    },
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title="Coloque seu software em operação"
        description="Um roteiro para você, proprietário do sistema, preparar e validar sua própria cópia."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          { label: "WhatsApp", query: wa },
          { label: "Inteligência artificial", query: ai },
        ].map(({ label, query }) => {
          const configured = query.data?.enabled && query.data?.has_api_key;
          return (
            <div className="rounded-2xl border bg-white p-5" key={label}>
              <div className="flex items-center gap-2 font-semibold">
                {configured ? (
                  <CheckCircle2 className="h-5 w-5 text-brand" />
                ) : (
                  <Circle className="h-5 w-5 text-muted-foreground" />
                )}
                {label}
              </div>
              <p className="mt-2 text-sm text-slate-500">
                {query.isError
                  ? "Não foi possível consultar. Confira em WhatsApp e IA."
                  : query.isPending
                    ? "Consultando configuração…"
                    : configured
                      ? "Credencial cadastrada e recurso habilitado. Execute o teste para validar a conexão."
                      : "Configuração pendente ou recurso desativado."}
              </p>
            </div>
          );
        })}
      </div>
      <div className="space-y-3">
        {steps.map((step, index) => (
          <article key={step.title} className="flex gap-4 rounded-xl border border-border bg-card p-5 sm:p-6">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-light font-bold text-brand-hover">
              {index + 1}
            </span>
            <div className="flex-1">
              <h2 className="font-semibold">{step.title}</h2>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">{step.text}</p>
              <Link
                to={step.to as never}
                className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-hover hover:underline"
              >
                Abrir configuração <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
