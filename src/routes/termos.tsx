import { createFileRoute, Link } from "@tanstack/react-router";
import { KortzoBrand } from "@/components/kortzo-brand";

export const Route = createFileRoute("/termos")({
  head: () => ({
    meta: [
      { title: "Termos de Uso | KORTZO" },
      {
        name: "description",
        content: "Termos e Condições de Uso da plataforma KORTZO de gestão e agendamento para barbearias.",
      },
    ],
  }),
  component: TermosPage,
});

function TermosPage() {
  return (
    <div className="min-h-screen bg-surface text-foreground">
      <header className="border-b bg-card/80 backdrop-blur">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link to="/" className="inline-flex">
            <KortzoBrand tone="light" size="sm" subtitle="Termos de Uso" />
          </Link>
          <Link to="/privacidade" className="text-xs font-medium text-muted-foreground hover:text-foreground underline">
            Política de Privacidade
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-10 space-y-6 text-sm leading-relaxed">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Termos de Uso — KORTZO</h1>
          <p className="text-xs text-muted-foreground mt-1">
            Versão 2026-01 • Última atualização: Janeiro de 2026
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">1. Objeto</h2>
          <p>
            A plataforma <strong>KORTZO</strong> oferece software como serviço (SaaS) para gestão de barbearias,
            incluindo agenda online, cadastro de clientes, controle financeiro, comissões, clube de assinaturas e
            integrações opcionais de comunicação. Ao criar uma conta ou utilizar o agendamento online, você declara ter
            lido e concordado com estes Termos de Uso e com a nossa{" "}
            <Link to="/privacidade" className="underline font-medium">
              Política de Privacidade
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">2. Cadastro, Teste Grátis e Assinatura</h2>
          <p>
            Novas barbearias recebem período de teste gratuito conforme indicado no plano escolhido, sem cobrança
            automática até que o titular opte pela contratação via checkout seguro (Stripe). Após o término do período
            de teste ou em caso de inadimplência, o acesso ao painel administrativo poderá ser temporariamente suspenso
            até a regularização do plano.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">3. Responsabilidades da Barbearia (Controladora)</h2>
          <p>
            Cada barbearia cadastrada é a única responsável pela veracidade das informações publicadas (serviços,
            preços, horários), pelo atendimento aos seus clientes finais e pelo cumprimento das leis aplicáveis de
            proteção de dados (LGPD no Brasil e RGPD em Portugal/UE) no tratamento dos dados dos seus clientes.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">4. Uso Aceitável e Segurança</h2>
          <p>
            É proibido utilizar a plataforma para envio de spam, tentativa de acesso não autorizado a dados de outras
            barbearias, automações abusivas contra a agenda pública ou qualquer atividade ilícita. Contas que violem
            estas regras podem ser suspensas ou encerradas sem aviso prévio.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">5. Cancelamento e Exclusão de Conta</h2>
          <p>
            O proprietário da barbearia pode cancelar sua assinatura a qualquer momento pelo Portal de Faturamento e
            solicitar o encerramento definitivo da conta diretamente em <strong>Configurações → Conta</strong>.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">6. Contato e Foro</h2>
          <p>
            Para dúvidas sobre estes Termos, suporte ou exercício de direitos, entre em contato pelo e-mail{" "}
            <a href="mailto:suporte@kortzo.com" className="underline font-medium">
              suporte@kortzo.com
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
