import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

import {
  formatDecisionKeyCs,
} from '../../pilot/decisionTerminalLabels';
import { formatOutcomeStatusCs } from '../../pilot/pilotVocabulary';
import { resolveRealEstateConcept } from '../../real-estate/catalog';
import { createTestBuilderRuntime } from '../../runtime/builderPackageTestInstall';
import {
  advisorIntroFromAiContext,
  faqItemsForExperience,
  faqItemsFromAiContext,
  faqItemsFromCanonicalHouseKnowledge,
} from './experiencePresentation';
import {
  getCanonicalHouseRuntimeContext,
  selectCanonicalHouseKnowledge,
} from '@embed-engine/object-house';
import { decisionReportPreviewFromTerminal } from '../DecisionReportPreview/DecisionReportPreviewViewModel';
import { recommendationViewFromTerminal } from '../PriorityEngine/RecommendationViewModel';
import { coachFaqItemsFromPriorities } from '../PriorityEngine/priorityCoachingDialogue';
import { createEmbedAISessionScope } from './embedAIService';
import { createRealEstateAdvisorContext } from './realEstateAdvisorContext';

it('grounds FAQ and chat in the selected historical concept and scopes their conversations separately', () => {
  const first = resolveRealEstateConcept('l02-dum-001');
  const second = resolveRealEstateConcept('l02-dum-002');
  assert.ok(first);
  assert.ok(second);

  const firstAdvisor = createRealEstateAdvisorContext(first);
  const secondAdvisor = createRealEstateAdvisorContext(second);
  assert.equal(firstAdvisor.object.objectId, first.concept.id);
  assert.equal(secondAdvisor.object.objectId, second.concept.id);
  assert.equal(firstAdvisor.object.attributes?.layout, first.house.layout);
  assert.equal(secondAdvisor.object.attributes?.layout, second.house.layout);
  assert.equal(firstAdvisor.object.attributes?.price, undefined);
  assert.equal(firstAdvisor.object.attributes?.landArea, undefined);
  assert.equal(firstAdvisor.object.attributes?.usableArea, undefined);
  assert.notEqual(firstAdvisor.object.attributes?.plotId, secondAdvisor.object.attributes?.plotId);
  assert.ok(firstAdvisor.object.knowledge?.entries.every((entry) => entry.id.startsWith(`${first.concept.id}:`)));
  assert.match(firstAdvisor.faq[0]!.answer, /historickou referenci.*prodány/);
  assert.match(firstAdvisor.object.knowledge?.entries[0]?.modelConstraints?.join(' ') ?? '', /Nedoplňuj odhady ceny, dostupnosti/);
  assert.equal(secondAdvisor.faq.length, 4);
  assert.match(secondAdvisor.faq[0]!.answer, /Podle archivu Domy s energií byl Dům 002 prodán/);
  assert.match(secondAdvisor.faq[2]!.answer, /Archivní nabídka uváděla výměru pozemku 1\s015\s*m²/);
  assert.match(secondAdvisor.faq[2]!.answer, /orientaci ke světovým stranám sama nedokládá/);
  assert.equal(secondAdvisor.object.attributes?.landArea, 1015);
  assert.equal(secondAdvisor.object.attributes?.price, undefined);
  assert.match(secondAdvisor.object.knowledge?.entries[0]?.modelConstraints?.join(' ') ?? '', /historickou realizaci nepředstavuj jako aktivní nabídku/);
  assert.equal(secondAdvisor.faq[2]?.answer, secondAdvisor.object.knowledge?.entries[2]?.text);

  const baseScope = {
    companyId: 'dse',
    projectId: 'l02',
    runtimeHouseId: 'house-modern-01',
    canonicalHouseId: null,
  };
  const houseScope = createEmbedAISessionScope(baseScope);
  const firstScope = createEmbedAISessionScope({ ...baseScope, realEstateConceptId: first.concept.id });
  const secondScope = createEmbedAISessionScope({ ...baseScope, realEstateConceptId: second.concept.id });
  assert.equal(houseScope, 'dse::l02::house-modern-01');
  assert.equal(new Set([houseScope, firstScope, secondScope]).size, 3);
});

describe('Runtime presentation ownership (ED-DA-01R)', () => {
  it('recommendation / FAQ / report preview project Terminal / AIContext only', () => {
    const layoutRuntime = createTestBuilderRuntime();
    layoutRuntime.dispatch(
      { type: 'ChangePriority', priorityIds: ['layout'] },
      2,
    );

    const designRuntime = createTestBuilderRuntime();
    designRuntime.dispatch(
      { type: 'ChangePriority', priorityIds: ['design'] },
      2,
    );

    const layout = layoutRuntime.getExperience()!.context.decision;
    const design = designRuntime.getExperience()!.context.decision;

    const recommendation = recommendationViewFromTerminal(layout.terminal);
    assert.equal(
      recommendation.title,
      formatDecisionKeyCs(layout.terminal.outcome.recommendation),
    );
    assert.equal(
      recommendation.matchScore,
      Math.round(layout.terminal.outcome.confidence * 100),
    );
    assert.deepEqual(
      recommendation.strengths,
      layout.terminal.outcome.rationale.map((key) => formatDecisionKeyCs(key)),
    );
    assert.deepEqual(
      recommendation.considerations,
      layout.terminal.outcome.unresolvedQuestions.map((key) =>
        formatDecisionKeyCs(key),
      ),
    );

    const faq = faqItemsFromAiContext(layout.ai);
    assert.equal(faq.length, layout.ai.outcome.rationale.length);
    assert.equal(
      faq[0]?.question,
      formatDecisionKeyCs(layout.ai.outcome.rationale[0]!),
    );
    assert.equal(
      faq[0]?.answer,
      formatOutcomeStatusCs(layout.ai.outcome.status),
    );
    assert.equal(
      advisorIntroFromAiContext(layout.ai),
      formatDecisionKeyCs(layout.ai.outcome.recommendation),
    );

    const preview = decisionReportPreviewFromTerminal(layout.terminal);
    assert.equal(
      preview.title,
      formatDecisionKeyCs(layout.terminal.outcome.recommendation),
    );
    assert.equal(
      preview.summary,
      formatOutcomeStatusCs(layout.terminal.outcome.status),
    );
    assert.deepEqual(
      preview.priorities,
      layout.terminal.outcome.completedMoveIds.map((id) =>
        formatDecisionKeyCs(id),
      ),
    );

    assert.notEqual(
      layout.terminal.outcome.recommendation,
      design.terminal.outcome.recommendation,
    );
    assert.notDeepEqual(
      recommendationViewFromTerminal(layout.terminal),
      recommendationViewFromTerminal(design.terminal),
    );
    assert.notDeepEqual(
      faqItemsFromAiContext(layout.ai),
      faqItemsFromAiContext(design.ai),
    );
  });

  it('uses natural coaching FAQ even before priorities are selected', () => {
    const runtime = createTestBuilderRuntime();
    const decision = runtime.getExperience()!.context.decision;
    const experienceFaq = faqItemsForExperience({
      ai: decision.ai,
      priorityIds: [],
    });

    assert.ok(experienceFaq.length >= 5);
    assert.ok(experienceFaq.every((item) => item.question.endsWith('?')));
    assert.ok(
      experienceFaq.every(
        (item) =>
          !/^(Podpora|Doporučení|Přechod|Vysvětlení|Pokračování):/i.test(
            item.question,
          ),
      ),
    );
  });

  it('presentation coaching FAQ derives from priorities without Runtime mutation', () => {
    const coach = coachFaqItemsFromPriorities(['privacy', 'plot']);
    assert.ok(coach.length > 3);
    assert.equal(coach[0]!.id, 'coach-faq:privacy');
    assert.equal(coach[1]!.id, 'coach-faq:plot');
    assert.match(coach[0]!.question, /soukromí/i);

    const layoutRuntime = createTestBuilderRuntime();
    layoutRuntime.dispatch(
      { type: 'ChangePriority', priorityIds: ['layout', 'privacy'] },
      2,
    );
    const decision = layoutRuntime.getExperience()!.context.decision;
    const experienceFaq = faqItemsForExperience({
      ai: decision.ai,
      priorityIds: decision.priorityIds,
    });
    assert.ok(experienceFaq.length > 3);
    assert.equal(experienceFaq[0]!.id, 'coach-faq:layout');
    assert.match(experienceFaq[0]!.question, /\?$/);
  });

  it('presents canonical FAQ with factual limitations and keeps model constraints separate', () => {
    const context = getCanonicalHouseRuntimeContext('modern-4kk');
    assert.ok(context);
    const knowledge = selectCanonicalHouseKnowledge(context, ['energy']);
    const faq = faqItemsFromCanonicalHouseKnowledge(knowledge);

    assert.equal(faq.length, 10);
    assert.ok(faq.every((item) => item.id.startsWith('energy-')));
    assert.match(
      faq.find((item) => item.id === 'energy-07')!.answer,
      /přesný finanční přínos samostatně nevyčísluje/i,
    );
  });

  it('persists FAQ open only after an explicit user expand', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const advisor = readFileSync(join(here, 'AIAdvisor.tsx'), 'utf8');
    const list = readFileSync(join(here, 'SuggestedQuestions.tsx'), 'utf8');
    assert.match(advisor, /type: 'OpenQuestion'/);
    assert.match(advisor, /onQuestionOpened={handleQuestionOpened}/);
    assert.match(list, /if \(next\) \{/);
    assert.match(list, /onQuestionOpened\?\.\(item\)/);
    assert.doesNotMatch(list, /useEffect\(\(\) => \{\s*onQuestionOpened/);
  });
});
