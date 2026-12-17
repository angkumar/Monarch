import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {CHAPTERS, COLORS} from '../film/theme';
import {OverviewChapter} from './product/OverviewChapter';
import {InvoicesChapter} from './product/InvoicesChapter';
import {ReconciliationChapter} from './product/ReconciliationChapter';
import {FindingsChapter} from './product/FindingsChapter';
import {ExpensesChapter} from './product/ExpensesChapter';
import {RevenueChapter} from './product/RevenueChapter';
import {AssistantChapter} from './product/AssistantChapter';

/**
 * Act 4 · Product. Seven short chapters, each with its own composition,
 * so the real interface never sits full-screen for long. Light and charcoal
 * scenes alternate for contrast.
 */
export const ProductScene: React.FC = () => {
  return (
    <AbsoluteFill style={{background: COLORS.paper, overflow: 'hidden'}}>
      <Sequence from={CHAPTERS.overview.from} durationInFrames={CHAPTERS.overview.duration} premountFor={30} name="04.1 · Overview">
        <OverviewChapter />
      </Sequence>
      <Sequence from={CHAPTERS.invoices.from} durationInFrames={CHAPTERS.invoices.duration} premountFor={30} name="04.2 · Invoices">
        <InvoicesChapter />
      </Sequence>
      <Sequence
        from={CHAPTERS.reconciliation.from}
        durationInFrames={CHAPTERS.reconciliation.duration}
        premountFor={30}
        name="04.3 · Reconciliation"
      >
        <ReconciliationChapter />
      </Sequence>
      <Sequence from={CHAPTERS.findings.from} durationInFrames={CHAPTERS.findings.duration} premountFor={30} name="04.4 · Discrepancy detection">
        <FindingsChapter />
      </Sequence>
      <Sequence from={CHAPTERS.expenses.from} durationInFrames={CHAPTERS.expenses.duration} premountFor={30} name="04.5 · Expenses">
        <ExpensesChapter />
      </Sequence>
      <Sequence from={CHAPTERS.revenue.from} durationInFrames={CHAPTERS.revenue.duration} premountFor={30} name="04.6 · Revenue">
        <RevenueChapter />
      </Sequence>
      <Sequence from={CHAPTERS.assistant.from} durationInFrames={CHAPTERS.assistant.duration} premountFor={30} name="04.7 · Finance assistant">
        <AssistantChapter />
      </Sequence>
    </AbsoluteFill>
  );
};
