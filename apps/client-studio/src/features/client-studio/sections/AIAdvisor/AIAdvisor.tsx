import { useEffect, useMemo, useRef, useState } from 'react';

import { ConversationError } from '@embed-engine/ai';
import { canonicalHouseKnowledgeEntries } from '@embed-engine/object-house';

import { SECTION_SURFACE_CLASS } from '../../section-surface';
import { useDecisionSessionRuntime } from '../../runtime/DecisionSessionRuntimeProvider';
import { useDecisionContext } from '../../runtime/useDecisionContext';
import { useRealEstateConcept } from '../../real-estate/RealEstateContext';
import { isHistoricalDemo002 } from '../../real-estate/catalog';
import { PILOT_SECTION_IDS } from '../../pilot/pilotVocabulary';
import {
  categorizeAiQuestion,
  useOptionalDecisionAnalytics,
} from '../../analytics';
import {
  AI_ADVISOR_CONVERSATION_CELL_CLASS,
  AI_ADVISOR_DISCLAIMER_CELL_CLASS,
  AI_ADVISOR_FAQ_COLUMN_CELL_CLASS,
  AI_ADVISOR_GRID_CLASS,
  AI_ADVISOR_HEADER_CELL_CLASS,
  AI_ADVISOR_INPUT_CELL_CLASS,
  AI_CHAT_CONTENT_CONTAINER_CLASS,
  FAQ_COLUMN_WIDTH_CLASS,
} from './ai-advisor-layout';
import { Conversation } from './Conversation';
import { Disclaimer } from './Disclaimer';
import {
  createEmbedAISessionScope,
  getEmbedAIService,
} from './embedAIService';
import {
  advisorOpeningForExperience,
  faqItemsFromCanonicalHouseKnowledge,
  faqItemsForExperience,
} from './experiencePresentation';
import { InputBar } from './InputBar';
import { SectionHeader } from './SectionHeader';
import { createRealEstateAdvisorContext } from './realEstateAdvisorContext';
import {
  DECISION_TOPIC_CHAT_EVENT,
  decisionTopicChatPrompt,
  type DecisionTopicChatDetail,
} from './decisionTopicChatBridge';
import { FaqList, FaqTitle } from './SuggestedQuestions';
import {
  AI_LOADING_RESPONSE,
  createMessageId,
  formatMessageTime,
  type Message,
} from './types';

function createAssistantSeed(text: string): Message {
  return {
    id: createMessageId(),
    role: 'assistant',
    text,
    time: formatMessageTime(new Date()),
  };
}

/**
 * AI Advisor — Priority coaching FAQ + seeded chat; live replies via AIService.
 */
export function AIAdvisor() {
  const {
    experience,
    houseKnowledge,
    chatHouseKnowledge,
    analyticsScope,
    dispatch,
  } = useDecisionSessionRuntime();
  const decision = useDecisionContext();
  const analytics = useOptionalDecisionAnalytics();
  const realEstate = useRealEstateConcept();
  const historicalDemo = isHistoricalDemo002(realEstate);
  const realEstateAdvisor = useMemo(
    () => realEstate === null ? null : createRealEstateAdvisorContext(realEstate),
    [realEstate],
  );
  const ai = experience.context.decision.ai;
  const priorityIds = experience.context.decision.priorityIds;
  const aiSessionScope = useMemo(
    () =>
      createEmbedAISessionScope({
        companyId: analyticsScope?.companyId ?? null,
        projectId: analyticsScope?.projectId ?? null,
        runtimeHouseId: analyticsScope?.houseId ?? null,
        canonicalHouseId: chatHouseKnowledge?.canonicalHouseId ?? null,
        realEstateConceptId: realEstate?.concept.id,
      }),
    [analyticsScope, chatHouseKnowledge?.canonicalHouseId, realEstate?.concept.id],
  );
  const faqItems = useMemo(() => {
    if (realEstateAdvisor !== null) {
      if (historicalDemo) return realEstateAdvisor.faq;
      // Keep priority coaching but omit facts from the legacy house package.
      return [...realEstateAdvisor.faq, ...faqItemsForExperience({ ai, priorityIds })];
    }
    return houseKnowledge !== null && houseKnowledge.priorityFaq.length > 0
      ? faqItemsFromCanonicalHouseKnowledge(houseKnowledge)
      : faqItemsForExperience({ ai, priorityIds });
  }, [ai, historicalDemo, houseKnowledge, priorityIds, realEstateAdvisor]);
  const openingText = useMemo(() => {
    if (historicalDemo && realEstateAdvisor !== null) return realEstateAdvisor.opening;
    const opening = advisorOpeningForExperience({ ai, priorityIds });
    return realEstateAdvisor === null ? opening : `${opening}\n\n${realEstateAdvisor.opening}`;
  }, [ai, historicalDemo, priorityIds, realEstateAdvisor]);
  const [inputValue, setInputValue] = useState('');
  const [messages, setMessages] = useState<Message[]>(() => [
    createAssistantSeed(openingText),
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const conversationLengthRef = useRef(1);
  conversationLengthRef.current = messages.length;
  const sendLockRef = useRef(false);
  const userHasSpokenRef = useRef(false);

  useEffect(() => {
    analytics?.aiSessionOpened(ai.id);
    return () => {
      analytics?.aiSessionEnded(conversationLengthRef.current);
    };
  }, [ai.id, analytics]);

  useEffect(() => {
    if (userHasSpokenRef.current) {
      return;
    }
    setMessages([createAssistantSeed(openingText)]);
  }, [ai.id, openingText]);


  useEffect(() => {
    userHasSpokenRef.current = false;
    sendLockRef.current = false;
    setInputValue('');
    setIsLoading(false);
    setMessages([createAssistantSeed(openingText)]);
  }, [aiSessionScope]);

  useEffect(() => {
    const handleDecisionTopic = (event: Event) => {
      const detail = (event as CustomEvent<DecisionTopicChatDetail>).detail;
      if (detail.houseId !== chatHouseKnowledge?.canonicalHouseId) return;
      setInputValue(decisionTopicChatPrompt(detail.topicTitle));
    };
    window.addEventListener(DECISION_TOPIC_CHAT_EVENT, handleDecisionTopic);
    return () => window.removeEventListener(DECISION_TOPIC_CHAT_EVENT, handleDecisionTopic);
  }, [chatHouseKnowledge?.canonicalHouseId]);

  const handleQuestionSelect = (question: string) => {
    setInputValue(question);
  };

  const handleQuestionOpened = (item: (typeof faqItems)[number]) => {
    dispatch({
      type: 'OpenQuestion',
      questionId: item.id,
      prompt: item.question,
    });
  };

  const handleSend = () => {
    const text = inputValue.trim();
    if (!text || sendLockRef.current || isLoading) {
      return;
    }

    userHasSpokenRef.current = true;
    sendLockRef.current = true;
    setIsLoading(true);
    setInputValue('');

    const now = new Date();
    const time = formatMessageTime(now);
    const userId = createMessageId();
    const pendingId = createMessageId();
    dispatch({
      type: 'SubmitChatQuestion',
      questionId: userId,
    });

    setMessages((current) => [
      ...current,
      { id: userId, role: 'user', text, time },
      {
        id: pendingId,
        role: 'assistant',
        text: AI_LOADING_RESPONSE,
        time,
      },
    ]);

    void (async () => {
      try {
        const result = await getEmbedAIService(aiSessionScope).sendMessage({
          message: text,
          decision,
          object: realEstateAdvisor?.object ?? (
            chatHouseKnowledge === null
              ? undefined
              : {
                  objectId: chatHouseKnowledge.canonicalHouseId,
                  knowledge: {
                    entries: canonicalHouseKnowledgeEntries(chatHouseKnowledge,
                      text.split(/\s+/).length <= 6
                        ? `${text} ${messages.filter(message => message.role === 'user').at(-1)?.text ?? ''}`
                        : text),
                  },
                }),
        });

        setMessages((current) =>
          current.map((message) =>
            message.id === pendingId
              ? {
                  ...message,
                  text: result.content,
                  time: formatMessageTime(new Date()),
                }
              : message,
          ),
        );

        analytics?.aiInteraction({
          questionCategory: categorizeAiQuestion(text),
          responseGenerated: true,
          clarificationRequested: false,
          conversationLength: conversationLengthRef.current,
        });
      } catch (error) {
        const userMessage =
          error instanceof ConversationError
            ? error.userMessage
            : 'Došlo k chybě při generování odpovědi. Zkuste to prosím znovu.';

        setMessages((current) =>
          current.map((message) =>
            message.id === pendingId
              ? {
                  ...message,
                  text: userMessage,
                  time: formatMessageTime(new Date()),
                }
              : message,
          ),
        );

        analytics?.aiInteraction({
          questionCategory: categorizeAiQuestion(text),
          responseGenerated: false,
          clarificationRequested: false,
          conversationLength: conversationLengthRef.current,
        });
      } finally {
        sendLockRef.current = false;
        setIsLoading(false);
      }
    })();
  };

  return (
    <section
      id={PILOT_SECTION_IDS.aiAdvisor}
      tabIndex={-1}
      aria-label="AI Advisor"
      className={`scroll-mt-header ${SECTION_SURFACE_CLASS}`}
      data-ai-context-id={ai.id}
    >
      <div className={AI_ADVISOR_GRID_CLASS}>
        <div className={AI_ADVISOR_FAQ_COLUMN_CELL_CLASS}>
          {historicalDemo ? (
            <div className={`${FAQ_COLUMN_WIDTH_CLASS} shrink-0`}>
              <h2 className="m-0 border-l-2 border-[#B8922D] pl-3 text-lg font-bold text-embed-brand-navy">
                Co si ověřit při výběru bydlení
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-embed-foreground-primary/75">
                Otázky k domu, pozemku a lokalitě, které vám pomohou při vlastní prohlídce.
              </p>
            </div>
          ) : <FaqTitle realEstate={realEstateAdvisor !== null} />}
          <FaqList
            items={faqItems}
            onQuestionSelect={handleQuestionSelect}
            onQuestionOpened={handleQuestionOpened}
          />
        </div>

        <div className={AI_ADVISOR_HEADER_CELL_CLASS}>
          {historicalDemo ? (
            <h2 className="m-0 border-b border-[#B8922D] pb-3 text-lg font-bold text-embed-brand-navy">
              Poradce CONIS
            </h2>
          ) : <SectionHeader />}
        </div>

        <div className={AI_ADVISOR_CONVERSATION_CELL_CLASS}>
          <div className={`${AI_CHAT_CONTENT_CONTAINER_CLASS} ${realEstate === null ? '' : 'desktop:!w-full'}`}>
            <Conversation messages={messages} />
          </div>
        </div>

        <div className={AI_ADVISOR_INPUT_CELL_CLASS}>
          <InputBar
            value={inputValue}
            onChange={setInputValue}
            onSend={handleSend}
            disabled={isLoading}
          />
        </div>

        <div className={AI_ADVISOR_DISCLAIMER_CELL_CLASS}>
          <Disclaimer />
        </div>
      </div>
    </section>
  );
}
