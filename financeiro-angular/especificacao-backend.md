# Especificação de backend — Aegon Works

**Situação:** proposta para implementação e validação; não descreve uma API já existente. A primeira versão do Angular mantém dados em memória. Este documento reúne o necessário para conectar a interface e migrar os comportamentos do HTML de referência; detalhes marcados como decisões pendentes exigem homologação de produto.

## 1. Objetivo e arquitetura

Atender inicialmente de uma a três empresas, com possibilidade de escalar conforme medições reais. Construir uma API HTTP independente em TypeScript/Hono, com entrada comum (gateway lógico) na Vercel e PostgreSQL no Neon. Agrupar rotas por domínio em uma aplicação implantável; uma rota por módulo não exige uma função ou microsserviço para cada operação. Requisições usuais serão síncronas. Arquivos exigem armazenamento de objetos privado, separado do PostgreSQL, cujo provedor será escolhido na fase de backend. Tarefas demoradas, como exportações grandes e importações, podem passar a processamento assíncrono.

A independência comercial dos módulos é obrigatória: uma empresa pode contratar apenas estoque ou uma combinação. Estoque funciona sem financeiro, compras ou doações; conexões entre módulos dependem da habilitação de ambos. Nenhum registro financeiro deverá surgir por efeito colateral de uma operação isolada de estoque.

## 2. Identidade, empresas e isolamento

- Identidade autenticada emitida por provedor a definir; não usar o perfil de demonstração do navegador como autenticação.
- Usuário pode pertencer a várias organizações; resolver a organização por vínculo validado no servidor. Todas as consultas, inclusive exportações, anexos, histórico e tarefas, devem filtrar `organization_id` e validar acesso. O identificador informado pelo cliente nunca autoriza acesso por si só.
- Tabelas de organizações, usuários, memberships, papéis, permissões, catálogo de módulos e habilitações. Controle por ação: visualizar, criar, editar, excluir, aprovar, exportar, importar, administrar usuários e anexos.
- Aplicar checagem de módulo contratado e permissão em toda rota e recurso. Proteção apenas por menu é insuficiente. Desativar módulo não apaga dados; definir retenção e acesso de leitura antes de comercializar.
- Login, recuperação de acesso, expiração, revogação, separação entre solicitante e aprovador e gestão de sessões dependem da escolha do provedor e da política aprovada. O servidor valida alçadas; não confiar em nome de aprovador digitado no front-end.

## 3. Convenções de API

Base sugerida `/api/v1`, JSON UTF-8, datas `YYYY-MM-DD`, instantes ISO 8601 com fuso UTC, UUIDs para recursos e valores monetários como inteiro em centavos (ou `numeric` no banco com serialização decimal por string, a padronizar). Não utilizar ponto flutuante para saldo. Listagens com filtros, ordenação e paginação por cursor ou `page`/`pageSize`, com limite máximo. Resposta de erro padronizada: `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [], "requestId": "..." } }`.

Status HTTP mínimos: 200 leitura/alteração, 201 criação, 204 exclusão quando adequada, 400 entrada inválida, 401 sessão ausente, 403 sem autorização ou módulo, 404 recurso inexistente ou de outra empresa, 409 conflito ou regra de negócio, 422 dados semanticamente inválidos e 429 limitação. Não divulgar detalhes de recursos de outras empresas. Operações críticas aceitam `Idempotency-Key` para evitar duplicação em reenvio; usar versão/ETag ou controle otimista em alterações concorrentes. O navegador não define autorização nem resultado de aprovação.

## 4. Modelo relacional proposto

Todas as entidades de negócio abaixo incluem `organization_id`, identificador, datas de criação/atualização e, quando aplicável, autor e versão. Usar chaves estrangeiras e índices compostos por empresa, exercício e filtros mais comuns. Não fazer cascata destrutiva em registros que tenham movimentos ou auditoria.

| Domínio | Entidades e campos essenciais |
| --- | --- |
| Comercial e acesso | `organizations`, `users`, `memberships`, `roles`, `permissions`, `module_catalog`, `organization_modules`. |
| Administração | `system_parameters` (chave, valor, tipo), `request_contacts` (nome, e-mail, perfil), `donation_rules` (limite anual, intervalo, canal), `alert_rules` (limiares e destinatários), configurações versionadas. |
| Planejamento | `fiscal_years` (ano, status, IPCA), `budget_items` (código, classificação, descrição), `budget_plans` (item, exercício, base, regra, parâmetro, proposta, aprovado, status), `budget_adjustments` (valor assinado, motivo, autorização, data), distribuição mensal e histórico. |
| Execução | `expenses` (data/competência, item, valor, fornecedor, documento, status, origem, observação), fornecedores e evidências; calcular pago e comprometido por status e exercício. |
| Agenda e governança | `recurrence_rules` (item, valor, meses inicial/final, ativo, aprovação), `monthly_forecasts`, `approval_requests`, `approval_decisions`, transferências e vínculos com origem; estados e justificativas com histórico. |
| Exceções | `exceptions` e `exception_events`, origem, tipo, gravidade, responsável, situação, resolução e justificativa. Distinguir ocorrências calculadas de exceções manuais. |
| Doações | `beneficiaries`, `donation_requests` (tipo, finalidade, valor, situação, canal, fornecedor, data, item opcional), evidências e histórico; política de recorrência por empresa. |
| Estoque | `products`, unidades, locais, saldos por local, `stock_movements` (entrada, saída, ajuste, origem), mínimo, alvo e histórico de conferência. |
| Aquisições / compras / infraestrutura | requisições, itens, cotações, fornecedores, ordens, eventos de acompanhamento, entregas, manutenção e vínculo opcional com estoque e orçamento. |
| Arquivos e operação | `attachments` (metadados, proprietário e chave de objeto), auditoria imutável, logs de importação, eventos de integração, backup e tarefas de exportação. |

Valores históricos aprovados, decisões, documentos, valores pagos e movimentos não podem ser reescritos silenciosamente. Definir cancelamento/estorno em vez de exclusão quando existir efeito financeiro ou de estoque. Definir o tratamento de dados pessoais de beneficiários, períodos de retenção e acesso com responsáveis pelo produto.

## 5. Endpoints por módulo

Os nomes abaixo são proposta, sujeitos à revisão dos contratos OpenAPI. Todos exigem autenticação e autorização pertinentes; filtros e paginação aplicam-se às listas.

| Grupo | Operações previstas |
| --- | --- |
| Sessão e empresas | `GET /me`, `GET /organizations`, `GET /organizations/{id}/modules`; administrar memberships, perfis e módulos mediante permissão. |
| Configurações | CRUD em `/settings/parameters`, `/settings/profiles`, `/settings/presets`, `/settings/contacts`, `/settings/donation-rules`, `/settings/alerts`; validar duplicação, referências e limites. Perfis atuais da interface não representam credenciais. |
| Exercícios e planejamento | CRUD em `/fiscal-years` e `/planning/items`; `POST /planning/items/{id}/proposal`, `/approval-requests`, `/budget-adjustments`; projeção por regra, IPCA, histórico de aprovação e saldos do exercício. Cópia de exercício deve ser transacional e deixar origem rastreável. |
| Orçamento e execução | `GET /budget/summary`, `GET /budget/items`, CRUD controlado de `/expenses`, cancelamento/estorno e `GET /expenses/{id}/history`. Receber filtros por ano, competência, item, categoria, fornecedor e situação. |
| Agenda | CRUD em `/recurrences`; `GET /monthly-forecasts?month=YYYY-MM`; ações de confirmar, reagendar e solicitar realocação, com histórico. Geração mensal deve ser idempotente. Previsão por si só não é pagamento ou reserva. |
| Aprovações | `GET /approvals`, `POST /approvals`, `GET /approvals/{id}`, `POST /approvals/{id}/decisions` com decisão e justificativa. Atribuir aprovador e conferir autorização, segregação e versão no servidor. |
| Pendências | `GET /exceptions`, `POST /exceptions`, `GET /exceptions/{id}`, `POST /exceptions/{id}/resolve` e reabertura. Filtros por origem, tipo, status, exercício e responsável. |
| Doações | CRUD em `/donations`, consulta de `/donations/recurrence`, transição de status, histórico e anexos. Vincular a orçamento somente quando ambos os módulos estiverem ativos e a regra aprovada assim exigir. |
| Estoque | CRUD em `/inventory/products`, `GET /inventory/balances`, `POST /inventory/movements`, conferências e histórico. Bloquear saída inválida conforme política homologada; usar transação e evitar saldo perdido em concorrência. |
| Compras e infraestrutura | CRUD em `/acquisitions` e `/purchase-requests`; cotações, decisões, pedidos de infraestrutura, recebimentos e manutenções com histórico. Recebimento e entrada de estoque devem ser operações explícitas e idempotentes. |
| Documentos | `POST /attachments/upload-intents`, confirmação de upload, download autenticado e exclusão condicionada; `/documents` para lista e situação de conferência. Leitura automática/OCR é futura e separada. |
| Relatórios | `/reports/budget`, `/transactions`, `/planning`, `/donations`, `/inventory`; filtros iguais aos da tela, exportação Excel fiel ao modelo homologado, autorização, limites e eventual tarefa assíncrona. Nunca fornecer planilha vazia como se representasse dados reais. |
| Backup e importação | exportação autorizada por organização, importação validada e versão de formato, prévia, relatório de erros, confirmação explícita e auditoria. Restauração integral e recuperação de desastre são processos administrativos definidos separadamente. |

## 6. Regras críticas e transações

1. **Planejamento:** proposta deriva de base e regra homologada (IPCA, percentual, valor fixo ou sem reajuste); aprovação identifica autor, data, versão e alçada. Não alterar valor aprovado silenciosamente. Ajustes autorizados compõem o vigente e mantêm trilha de auditoria.
2. **Disponibilidade:** saldo = aprovado + ajustes − pago − comprometido, de acordo com exercício e política de status. Evitar dupla contagem entre previsão, pedido, doação e despesa associada. Transações de reserva/consumo devem verificar saldo com controle de concorrência; definir fluxo para valor insuficiente e exceções autorizadas.
3. **Despesas:** validar data, exercício, rubrica, valor, origem e transições. Documento ausente pode gerar pendência conforme regra; comprovantes são evidências, não confirmação automática de pagamento. Cancelamento, alteração e estorno devem manter histórico.
4. **Agenda:** previsão não movimenta saldo. Confirmar, comprometer ou pagar segue transições definidas; reprogramação e realocação registram quem decidiu e por quê. Regra de primeiro dia útil sem feriados observada na referência precisa de homologação antes da implementação.
5. **Aprovações:** validar atribuição, vínculo e perfil efetivo; impedir autoaprovação quando exigido. Aprovar, reprovar e devolver exigem justificativa conforme regra homologada. Decisão e seu efeito de negócio ocorrem na mesma transação ou com padrão de entrega confiável.
6. **Doações:** avaliar apoios aprovados/executados por beneficiário e período com limite anual e intervalo configurados; normalização de nomes não é identidade confiável. Definir identificador único, janela temporal, exceção, justificativa e privacidade. O snapshot registra apoio em produtos/serviços; confirmar regras de orçamento e não presumir repasse financeiro.
7. **Estoque e compras:** saldo deriva do histórico de movimentos; atualizar com bloqueio apropriado e idempotência. Definir tratamento de saldo negativo, unidades, lotes, conferência, entregas parciais e correções. Integrar com compras/orçamento somente quando contratados.
8. **Anexos:** limites, formatos, inspeção de conteúdo, criptografia, acesso temporário, varredura de malware, retenção e remoção segura devem ser definidos; arquivos privados nunca devem receber URL pública permanente. Falha de upload não deve produzir evidência válida.
9. **Auditoria:** registrar organização, ator autenticado, recurso, ação, instante, origem, antes/depois relevante e `requestId`; proteger contra alteração e omitir segredos e dados desnecessários. Definir retenção e acesso de auditoria.

## 7. Migrations de banco e dados legados

Usar migrations de schema versionadas e reproduzíveis, com verificação de integridade, índices, revisão e plano de reversão/compensação por versão; executar primeiro em ambientes isolados. Regras de seed devem ser idempotentes. Planejar expansão/contração para alterações incompatíveis. Não confundir as migrations de schema com a importação do HTML/JSON legado.

A importação de dados reais exige mapeamento de campos e IDs, normalização de beneficiários, arquivos e exercícios, deduplicação, relatório de rejeições, prévia por organização, cópia de segurança e reconciliação de totais, saldos, contagens e documentos. Executar ensaio com dados autorizados e restaurar ambiente de teste antes do corte. O snapshot anonimizado não comprova quais dados reais existem.

## 8. Integração Angular e testes

Substituir dados em memória por serviços por domínio, com contratos tipados, interceptadores para sessão, organização e erros, estados de carregamento/erro/vazio, paginação e cancelamento de requisição. Após gravações, atualizar consultas relacionadas; tratar 401/403/409 sem perder rascunho. Implementar proteção contra reenvio e revisão de alterações concorrentes. Não guardar tokens sensíveis em código nem expor segredos do servidor.

Validar unidade e integração para cálculos monetários, transições, duplicidade/idempotência e recorrência; testes de API com duas empresas, usuários e combinações de módulos; concorrência sobre saldos e estoque; autorização por ação e arquivos; auditoria; importação com rejeições e restauração. Homologar fluxos de ponta a ponta em tela, incluindo falhas de rede, estados vazios, telas pequenas e acessibilidade. Comparar funcionalidades e regras com o HTML e dossiê, registrando decisões e diferenças aprovadas.

## 9. Operação e evolução

Separar desenvolvimento, homologação e produção, bancos, credenciais e armazenamento. Configurar segredos por ambiente, HTTPS, CORS restrito, validação de payload, rate limiting, proteção de logs, monitoramento e alertas. Medir disponibilidade, erros, tempo de resposta p50/p95, tempo de banco, conexões, volume e consumo. Definir metas, limites e responsabilidades após medições do piloto. Verificar planos, preços e termos vigentes da Vercel/Neon antes de uso comercial; o limite gratuito não garante capacidade ou autorização para produção comercial. Exercitar backup e restauração e escolher região e pool de conexões conforme testes. Investigar consultas e índices antes de migrar infraestrutura; AWS ou expansão na Vercel são opções a avaliar.

## 10. Decisões e trabalho pendentes

- Escolher provedor de identidade, armazenamento de objetos, biblioteca de banco/migrations e formato monetário definitivo.
- Homologar regras exatas de orçamento, aprovações, calendário, recorrência de doações, exclusão, estoque e política de retenção.
- Definir contratos OpenAPI, esquema SQL, papéis e permissões detalhadas, disponibilidade alvo, orçamento operacional e limites de upload.
- Planejar migração dos dados reais, ensaio de restauração, configuração comercial e testes de carga com observabilidade.
- Completar e homologar a paridade do frontend: várias telas atuais ainda são demonstrativas e não representam implementação integral das regras do snapshot.
