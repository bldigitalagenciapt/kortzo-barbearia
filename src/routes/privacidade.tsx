import { createFileRoute, Link } from "@tanstack/react-router";
import { KortzoBrand } from "@/components/kortzo-brand";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Política de Privacidade (LGPD / RGPD) | KORTZO" },
      {
        name: "description",
        content: "Política de Privacidade e Proteção de Dados da plataforma KORTZO em conformidade com LGPD e RGPD.",
      },
    ],
  }),
  component: PrivacidadePage,
});

function PrivacidadePage() {
  return (
    <div className="min-h-screen bg-surface text-foreground">
      <header className="border-b bg-card/80 backdrop-blur">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link to="/" className="inline-flex">
            <KortzoBrand tone="light" size="sm" subtitle="Política de Privacidade" />
          </Link>
          <Link to="/termos" className="text-xs font-medium text-muted-foreground hover:text-foreground underline">
            Termos de Uso
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-10 space-y-6 text-sm leading-relaxed">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Política de Privacidade — KORTZO</h1>
          <p className="text-xs text-muted-foreground mt-1">
            Versão 2026-01 • Conformidade com a LGPD (Lei nº 13.709/2018 — Brasil) e o RGPD (Regulamento UE 2016/679 — Portugal/UE)
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">1. Papéis no Tratamento de Dados</h2>
          <p>
            No relacionamento com os donos e colaboradores das barbearias, a <strong>KORTZO</strong> atua como{" "}
            <strong>Controladora</strong> dos dados cadastrais e de faturamento. Nos agendamentos realizados pelos
            clientes finais nas páginas públicas das barbearias, a <strong>barbearia</strong> atua como Controladora e a
            KORTZO atua como <strong>Operadora / Subcontratante</strong> dos dados necessários para a prestação do
            serviço.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">2. Dados Coletados (Princípio da Minimização)</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong>Clientes finais (agendamento online):</strong> apenas nome, telefone/WhatsApp e e-mail opcional,
              além de data/hora do serviço escolhido e registro do aceite desta política.
            </li>
            <li>
              <strong>Barbearias (assinantes):</strong> nome do responsável, nome da barbearia, e-mail, telefone
              comercial, CPF/CNPJ (Brasil) ou NIF (Portugal), dados de configuração da agenda e histórico de assinatura.
            </li>
            <li>
              <strong>Pagamentos:</strong> processados diretamente pela <strong>Stripe</strong>; a KORTZO não armazena
              números de cartão de crédito.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">3. Finalidade e Base Legal</h2>
          <p>
            Os dados são tratados estritamente para: (a) execução de contrato e realização de agendamentos; (b) envio de
            confirmações e lembretes de horário quando autorizado; (c) prevenção a fraudes e segurança da plataforma; e
            (d) cumprimento de obrigações legais e fiscais.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">4. Isolamento, Segurança e Armazenamento</h2>
          <p>
            Os dados são isolados por barbearia com controle de acesso em nível de linha (Row Level Security), tráfego
            criptografado via HTTPS/TLS e autenticação protegida. Utilizamos provedores de infraestrutura em nuvem
            aderentes a padrões internacionais de segurança (Supabase, Vercel e Stripe).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">5. Seus Direitos (LGPD e RGPD)</h2>
          <p>Você tem direito a solicitar a qualquer momento:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Confirmação e acesso aos seus dados pessoais;</li>
            <li>Correção de dados incompletos, inexatos ou desatualizados;</li>
            <li>
              <strong>Eliminação ou anonimização</strong> dos dados (clientes finais podem solicitar diretamente à
              barbearia, que dispõe de botão de anonimização LGPD/RGPD no painel; proprietários de barbearia podem
              encerrar a própria conta em <strong>Configurações → Conta</strong>);
            </li>
            <li>Revogação de consentimento e portabilidade, nos termos da lei.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">6. Encarregado de Proteção de Dados (DPO)</h2>
          <p>
            Para exercer seus direitos ou tirar dúvidas sobre privacidade, escreva para{" "}
            <a href="mailto:privacidade@kortzo.com" className="underline font-medium">
              privacidade@kortzo.com
            </a>
            .
          </p>
        </section>

        <div className="pt-4 border-t">
          <Link to="/" className="text-xs text-muted-foreground hover:text-foreground underline">
            ← Voltar para a página inicial
          </Link>
        </div>
      </main>
    </div>
  );
}
