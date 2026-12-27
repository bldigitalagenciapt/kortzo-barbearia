# BarbeiroPro AI — V2 comercial (entrega em fases)

O pedido cobre ~8 grandes módulos (cerca de 25 tabelas novas e 30+ telas). Fazer tudo de uma vez traria alto risco de quebrar o booking, o login e o financeiro em produção. A proposta é entregar em 6 fases, cada uma com migração só aditiva, build verde, revisão de RLS e preview validado antes da próxima. Nada é publicado.

## Fase 1 — Base, LP e experiência (primeiro)
- LP: remover "Base44"/"Blink" e estatísticas sem comprovação; seção separada "Template Lovable da TurboSaaS Academy" (remix explicado de forma honesta); CTAs funcionando (demo e planos).
- Navegação mobile (gaveta) para tenant, demo e master; revisão responsiva das telas atuais.
- Biblioteca de máscaras e validação pt-BR (telefone/WhatsApp, CPF/CNPJ, dinheiro, e-mail) aplicada aos formulários atuais.
- Upload real (armazenamento de arquivos com isolamento por empresa): logo, foto de profissional e foto de produto, com preview, limite de 2MB, JPG/PNG/WebP e imagem padrão.
- Padronizar estados de vazio, carregamento, erro e confirmação de exclusão.

## Fase 2 — Agenda e booking
- Tabelas: `booking_settings` (antecedência mín/máx, intervalo entre atendimentos, política de cancelamento), `schedule_block` (bloqueios/folgas/férias/feriados), `waitlist_entry`.
- RPC de horários disponíveis no servidor: work_schedule + duração + intervalos + bloqueios + conflitos, com trava contra agendamento concorrente.
- Wizard público mobile-first com "qualquer profissional"; reagendar/cancelar por token.
- Agenda interna: confirmar, check-in, iniciar, concluir, não compareceu, cancelar, reagendar, abrir comanda. Relatórios separam cancelamento de no-show.

## Fase 3 — Comanda, caixa, estoque, comissões
- Snapshot de preço/custo/comissão ao fechar comanda.
- `stock_movement` (entrada, venda, ajuste, perda, inventário), estoque mínimo e alertas.
- `cash_session` + `cash_movement` (abertura/fechamento, sangria, suprimento, divergência, resumo por forma de pagamento).
- Regras de comissão por serviço/produto/profissional; `commission_payout` com pendente/pago e extrato.
- Tela enxuta do profissional (agenda, atendimentos e comissão própria).

## Fase 4 — Clientes e crescimento
- Timeline do cliente, segmentos automáticos (novo, recorrente, VIP, inativo 30/60/90, aniversariante, risco).
- Consentimentos separados (transacional / marketing) com opt-out.
- Livro de pontos de fidelidade auditável, pacotes de serviços com validade.
- Campanhas: rascunho → público → template → agendamento → status/resultados (sem envio sem integração).

## Fase 5 — WhatsApp por QR (Evolution API)
- SuperAdmin: "WhatsApp e integrações" (URL, chave global mascarada, webhook base, testar conexão, tutorial).
- Tenant: tela WhatsApp com status, gerar QR, reconectar, desconectar, diagnóstico. Uma instância por empresa.
- Webhook assinado e idempotente; templates com variáveis e preview; fila/log de mensagens com destinatário mascarado.
- Camada de provedor intercambiável (Evolution hoje, Meta oficial depois).
- Sem credenciais: "aguardando configuração do SuperAdmin" — sem QR falso, sem envio simulado.

## Fase 6 — SuperAdmin detalhado, relatórios e demo
- Dashboard master com números reais (ativos/trial/inadimplentes/cancelados, MRR, novos, churn, volume, saúde das integrações).
- Lista com filtros e alertas; página detalhada por barbearia; impersonação registrada em `audit_log`.
- Tutorial de webhooks de checkout com exemplos, teste e logs.
- Relatórios completos com filtros (hoje, ontem, 7d, 30d, personalizado); projeções rotuladas "estimativa".
- Demo cobrindo as novas áreas, com dados fictícios sinalizados e sem gravar nada.
- Checklist de onboarding + "saúde da implantação" para o dono.

## Validação em toda fase
Typecheck/lint, navegação de todas as rotas tenant/pública/demo/master, teste de isolamento entre empresas nas tabelas novas, resumo dos arquivos e migrações, riscos e URL de preview.

## Detalhes técnicos
- Migrações só aditivas; colunas novas nulas ou com valor padrão; nenhuma remoção.
- Toda tabela nova: `company_id`, GRANTs, RLS com `has_company_access(company_id)` + super admin, `service_role` full.
- Operações privilegiadas e chaves de terceiros apenas em server functions / rotas `/api/public/*` com verificação de assinatura.
- Bucket de storage com policies por pasta `{company_id}/...`.
