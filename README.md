# Catraca

MVP de venda e operação de ingressos para eventos pequenos, com interface web, API de parceiros, gateway de pagamento simulado e controle transacional de lotação.

## O que o produto faz

- Visitantes consultam a vitrine de eventos publicados.
- Participantes criam conta, compram ingressos e acompanham seus ingressos em **Meus ingressos**.
- Organizadores criam, editam, publicam, cancelam e operam seus próprios eventos.
- Parceiros consultam eventos, compram ingressos e consultam o status pela API.
- O painel consolida vendas, check-ins, vagas, receita histórica e estornos.

## Pré-requisitos

- Node.js LTS e npm
- Git
- Docker com Docker Compose

Não é necessário executar `npm install`, criar `.env` ou configurar uma chave de pagamento. O harness instala as dependências bloqueadas no lockfile e aplica as migrações e a seed.

## Executar

```bash
# Subir aplicação e banco, aplicar migrações e carregar a seed
npm run up

# Encerrar aplicação e banco
npm run down

# Executar verificação de artefatos, typecheck, migrações, seed e testes
npm run gates
```

Para gates em worktrees paralelos:

```bash
GATE_PROJECT=catraca-wt-f04 npm run gates
```

## Endereços

| Serviço | URL |
| :--- | :--- |
| Interface web (`$WEB`) | `http://localhost:3000` |
| API e API de parceiros (`$API`) | `http://localhost:3000` |
| Healthcheck | `http://localhost:3000/api/health` |

## Credenciais da seed

| Perfil | E-mail | Senha |
| :--- | :--- | :--- |
| Organizador A | `org.a@catraca.local` | `OrgA@123` |
| Organizador B | `org.b@catraca.local` | `OrgB@123` |
| Participante | `participante@catraca.local` | `Part@123` |

Chave da API de parceiros:

```text
catraca-partner-secret-key
```

Envie-a no cabeçalho `X-Api-Key`.

## Teste rápido da API

```bash
export API=http://localhost:3000
export KEY=catraca-partner-secret-key

curl -s \
  -H "X-Api-Key: $KEY" \
  "$API/api/partner/events"
```

Rotas de parceiros:

| Rota | Uso |
| :--- | :--- |
| `GET /api/partner/events` | Lista eventos publicados e suas vagas disponíveis. |
| `POST /api/partner/events/:eventId/purchases` | Compra um ingresso; retorna `202 pending`. |
| `GET /api/partner/tickets/:ticketId` | Consulta status e check-in do ingresso. |

Sem `X-Api-Key`, ou com chave inválida, as três rotas respondem `401 {"error":"unauthorized"}`.

## Gateway simulado

O modo padrão não exige credenciais externas.

| Final do cartão | Resultado | Atraso |
| :---: | :--- | :---: |
| `0001` | `confirmed` | 2 a 5 s |
| `0002` | `declined` | 2 a 5 s |
| `0003` | `confirmed` | 30 a 40 s |
| `0004` | `declined` | 30 a 40 s |
| Outro final | `declined` | 2 a 5 s |

Exemplos válidos:

```text
4000000000000001
4000000000000002
4000000000000003
4000000000000004
```

## Decisões principais

### Stack

- Backend: Node.js, TypeScript e Express.
- Banco: PostgreSQL 16.
- Frontend: SPA em JavaScript modular, sem etapa de bundler.
- Ambiente: Docker Compose; o PostgreSQL e a aplicação sobem por um único comando.

### Concorrência e lotação

Compras e redução de lotação usam a mesma transação e obtêm `SELECT ... FROM events WHERE id = $1 FOR UPDATE` antes de contar ingressos `pending + confirmed`. A contagem e a inserção são serializadas no PostgreSQL, evitando *overselling* sob requisições simultâneas.

### Gateway, cancelamento e estorno

A compra faz commit do ingresso `pending` e responde antes do processamento do gateway. A resolução só atualiza linhas que continuam `pending` e pertencem a evento não cancelado:

```sql
WHERE t.status = 'pending'
  AND e.status != 'cancelled'
```

Ao cancelar, o evento muda imediatamente para `cancelled`. Um worker assíncrono e um reconciliador periódico convertem `confirmed` em `refunded` e `pending` em `cancelled`, respeitando a janela de 10 segundos.

### Painel e preço histórico

Cada ingresso grava `price_cents` no momento da compra. A receita soma somente ingressos `confirmed` por esse valor histórico; `pending`, `declined`, `cancelled` e `refunded` não entram na receita.

### Acesso

Rotas de organizador exigem sessão com papel `organizer` e filtram pelo `organizer_id`. Listagem, URL direta, check-in, cancelamento e painel não retornam dados de eventos pertencentes a outro organizador.

## Artefatos de SDD

| Artefato | Local |
| :--- | :--- |
| Porta de entrada dos agentes | [AGENTS.md](./AGENTS.md) |
| Referências para outras ferramentas | [CLAUDE.md](./CLAUDE.md) e [GEMINI.md](./GEMINI.md) |
| Estado do projeto | [project-state.json](./project-state.json) |
| PRD | [docs/prd.md](./docs/prd.md) |
| Harness | [scripts/](./scripts/) |
| Código | [src/](./src/) |
| Testes | [tests/](./tests/) |

### Features

| Feature | Spec | Plano | Contrato | Relatório |
| :--- | :--- | :--- | :--- | :--- |
| F01 — Autenticação e acesso | [spec](./docs/features/F01-auth-access/spec.md) | [plano](./docs/features/F01-auth-access/plan.md) | [contrato](./docs/features/F01-auth-access/contract.md) | [eval-01](./docs/features/F01-auth-access/reports/eval-01.md) |
| F02 — Eventos e vitrine | [spec](./docs/features/F02-events-showcase/spec.md) | [plano](./docs/features/F02-events-showcase/plan.md) | [contrato](./docs/features/F02-events-showcase/contract.md) | [eval-01](./docs/features/F02-events-showcase/reports/eval-01.md) |
| F03 — Compras, gateway e API | [spec](./docs/features/F03-purchases-gateway/spec.md) | [plano](./docs/features/F03-purchases-gateway/plan.md) | [contrato](./docs/features/F03-purchases-gateway/contract.md) | [eval-01](./docs/features/F03-purchases-gateway/reports/eval-01.md) |
| F04 — Check-in | [spec](./docs/features/F04-checkin/spec.md) | [plano](./docs/features/F04-checkin/plan.md) | [contrato](./docs/features/F04-checkin/contract.md) | [eval-01](./docs/features/F04-checkin/reports/eval-01.md) |
| F05 — Cancelamento e estorno | [spec](./docs/features/F05-cancellation-refunds/spec.md) | [plano](./docs/features/F05-cancellation-refunds/plan.md) | [contrato](./docs/features/F05-cancellation-refunds/contract.md) | [eval-01](./docs/features/F05-cancellation-refunds/reports/eval-01.md) |
| F06 — Painel | [spec](./docs/features/F06-event-dashboard/spec.md) | [plano](./docs/features/F06-event-dashboard/plan.md) | [contrato](./docs/features/F06-event-dashboard/contract.md) | [eval-01](./docs/features/F06-event-dashboard/reports/eval-01.md) |

## Primeiro pull request e histórico de entrega

- [PR #1 — entrega inicial do MVP Catraca](https://github.com/raphaelluzo-qa/ia-desafio-brief-ao-produto-modo-agente/pull/1): integra `F01` a `F06` em um único commit de entrega contra `main`.
- A `main` recebe apenas um commit-base técnico antes do PR, necessário para que o GitHub tenha uma branch de destino em um repositório inicialmente vazio.
- Os relatórios existentes citam commits de um histórico anterior que não pertence a este repositório. Novas avaliações devem registrar os commits reais de `main` em arquivos novos, sem editar relatórios já versionados.
- Esta entrega inicial não comprova uma wave paralela por PRs; essa exigência precisa de PRs e branches separados para `F04` e `F05` em uma reexecução do fluxo.

## Limites do MVP

Não fazem parte do escopo:

- deploy ou infraestrutura externa;
- gateway real, e-mail ou notificações;
- aplicativo mobile;
- cadastro de organizador pelo produto;
- compra de mais de um ingresso por transação;
- mapa de assentos, transferência ou cancelamento individual de ingresso;
- atualização em tempo real por WebSocket/SSE.

O gateway simulado usa timers no processo. A recuperação pós-reinício de compras `pending` que ainda não receberam a resposta não faz parte do fluxo exigido pelo desafio.
