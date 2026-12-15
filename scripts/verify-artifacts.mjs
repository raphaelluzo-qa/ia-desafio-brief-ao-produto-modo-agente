import fs from 'node:fs';
import path from 'node:path';

const requiredFiles = [
  'README.md',
  'AGENTS.md',
  'CLAUDE.md',
  'GEMINI.md',
  'project-state.json',
  'docs/prd.md',
  'docs/features/F01-auth-access/spec.md',
  'docs/features/F01-auth-access/plan.md',
  'docs/features/F01-auth-access/contract.md',
  'docs/features/F02-events-showcase/spec.md',
  'docs/features/F02-events-showcase/plan.md',
  'docs/features/F02-events-showcase/contract.md',
  'docs/features/F03-purchases-gateway/spec.md',
  'docs/features/F03-purchases-gateway/plan.md',
  'docs/features/F03-purchases-gateway/contract.md',
  'docs/features/F04-checkin/spec.md',
  'docs/features/F04-checkin/plan.md',
  'docs/features/F04-checkin/contract.md',
  'docs/features/F05-cancellation-refunds/spec.md',
  'docs/features/F05-cancellation-refunds/plan.md',
  'docs/features/F05-cancellation-refunds/contract.md',
  'docs/features/F06-event-dashboard/spec.md',
  'docs/features/F06-event-dashboard/plan.md',
  'docs/features/F06-event-dashboard/contract.md',
];
const requiredFeatureIds = ['F01', 'F02', 'F03', 'F04', 'F05', 'F06'];

for (const rel of requiredFiles) {
  const full = path.resolve(process.cwd(), rel);
  if (!fs.existsSync(full)) {
    console.error(`[verify-artifacts] Artefato obrigatório ausente: ${rel}`);
    process.exit(1);
  }
}

const state = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'project-state.json'), 'utf8'));
const stateFeatures = state.features && typeof state.features === 'object' ? state.features : {};

for (const id of requiredFeatureIds) {
  const feature = stateFeatures[id];
  if (!feature) {
    console.error(`[verify-artifacts] Feature ausente em project-state.json: ${id}`);
    process.exit(1);
  }

  if (feature.status !== 'completed') {
    console.error(
      `[verify-artifacts] Status inválido para ${id} em project-state.json: ${String(feature.status)}`,
    );
    process.exit(1);
  }

  if (
    typeof feature.latestEvaluationReport !== 'string' ||
    feature.latestEvaluationReport.length === 0
  ) {
    console.error(`[verify-artifacts] Relatório mais recente ausente para ${id}.`);
    process.exit(1);
  }

  const reportPath = path.resolve(process.cwd(), feature.latestEvaluationReport);
  if (!fs.existsSync(reportPath)) {
    console.error(
      `[verify-artifacts] Relatório listado em project-state.json para ${id} não existe: ${feature.latestEvaluationReport}`,
    );
    process.exit(1);
  }

  const report = fs.readFileSync(reportPath, 'utf8');
  for (const marker of ['Data da avaliação', 'Commit avaliado', 'Ferramenta e Modelo', 'Veredito Final']) {
    if (!report.includes(marker)) {
      console.error(`[verify-artifacts] Relatório de ${id} sem campo obrigatório: ${marker}`);
      process.exit(1);
    }
  }
}

console.log('[verify-artifacts] Artefatos SDD e project-state.json verificados com sucesso.');
