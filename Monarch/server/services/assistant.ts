import { formatMoney, dollarsToCents, percentChange } from '@shared/money';
import { aiChat, aiConfig } from './ai';
import { getExpensesView, getOverview, getRevenue, loadInvoiceViews } from './financials';
import type { Severity } from '@shared/schemas';
import { monthStart, todayIso } from '../lib/http';

export interface AssistantCitation {
  type: 'invoice' | 'expense' | 'finding' | 'customer' | 'inventory' | 'report';
  id: string;
  label: string;
  link: string;
  amountCents?: number;
}

export interface AssistantAnswer {
  content: string;
  citations: AssistantCitation[];
  meta: {
    mode: 'computed' | 'model';
    factCount: number;
    note: string;
    model?: string;
  };
}

function changePhrase(current: number, previous: number): string {
  const change = percentChange(current, previous);
  if (change === null) return previous === 0 ? 'there was no prior value to compare' : 'the prior period was zero';
  if (Math.abs(change) < 0.5) return 'about the same as the previous period';
  return `${Math.abs(change).toFixed(1)}% ${change > 0 ? 'higher' : 'lower'} than the previous period`;
}

function uniqueCitations(citations: AssistantCitation[]): AssistantCitation[] {
  const seen = new Set<string>();
  return citations.filter((citation) => {
    const key = `${citation.type}:${citation.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function classifyQuestion(question: string): string {
  const text = question.toLowerCase();
  if (/(overdue|late|past due|unpaid)/.test(text)) return 'overdue';
  if (/(vendor|supplier)/.test(text) && /(over|more|charge|charg|price|expect|expensive)/.test(text)) return 'vendor';
  if (/(unusual|odd|pattern|anomal|strange|suspicious)/.test(text)) return 'unusual';
  if (/(investigate|priority|first|risk|attention)/.test(text)) return 'investigate';
  if (/(largest|biggest|top|most expensive)/.test(text) && /(expense|spend|cost|charge|bill)/.test(text)) return 'largest';
  if (/(revenue|income|sales|earn|collect)/.test(text)) return 'revenue';
  if (/(spend|spent|expense|cost)/.test(text)) return 'spend';
  if (/(cash|balance|runway|profit|net)/.test(text)) return 'cash';
  if (/(invoice|payment|receivable)/.test(text)) return 'invoices';
  return 'summary';
}

export async function answerQuestion(
  businessId: string,
  question: string,
  currency: string,
): Promise<AssistantAnswer> {
  const today = todayIso();
  const from = monthStart(today);
  const to = today;
  const overview = getOverview(businessId, from, to);
  const expenses = getExpensesView(businessId, from, to);
  const revenue = getRevenue(businessId, from, to);
  const invoiceViews = loadInvoiceViews(businessId);
  const intent = classifyQuestion(question);
  const moneyExact = (cents: number) => formatMoney(cents, currency);
  const citations: AssistantCitation[] = [];
  const lines: string[] = [];
  let factCount = 0;

  const addInvoiceCitation = (id: string, label: string, amountCents?: number) => {
    citations.push({ type: 'invoice', id, label, link: `/app/invoices/${id}`, amountCents });
  };

  if (intent === 'overdue') {
    if (overview.metrics.overdueCount === 0) {
      lines.push('No customer invoices are overdue right now.');
    } else {
      lines.push(
        `${overview.metrics.overdueCount} customer ${overview.metrics.overdueCount === 1 ? 'invoice is' : 'invoices are'} overdue, with ${moneyExact(overview.metrics.overdueCents)} still unpaid.`,
      );
      lines.push('');
      for (const invoice of overview.metrics.overdueInvoices) {
        lines.push(
          `• ${invoice.number} · ${invoice.counterparty} · ${moneyExact(invoice.balanceCents)} · ${invoice.daysOverdue} days overdue`,
        );
        addInvoiceCitation(invoice.id, `${invoice.number} · ${invoice.counterparty}`, invoice.balanceCents);
        factCount += 1;
      }
      if (overview.metrics.overdueCount > overview.metrics.overdueInvoices.length) {
        lines.push(`…and ${overview.metrics.overdueCount - overview.metrics.overdueInvoices.length} more on the Revenue page.`);
      }
    }
    const overdueBills = invoiceViews.filter(
      (invoice) => invoice.direction === 'payable' && invoice.isOverdue && invoice.balanceCents > 0,
    );
    if (overdueBills.length > 0) {
      lines.push('');
      lines.push(
        `${overdueBills.length} vendor ${overdueBills.length === 1 ? 'bill is' : 'bills are'} also past due, totalling ${moneyExact(overdueBills.reduce((sum, invoice) => sum + invoice.balanceCents, 0))}.`,
      );
    }
  } else if (intent === 'spend') {
    lines.push(
      `You recorded ${moneyExact(overview.metrics.expensesCents)} in expenses from ${from} to ${to}. This is ${changePhrase(overview.metrics.expensesCents, overview.metrics.expensesPreviousCents)}.`,
    );
    if (expenses.categories[0]) {
      const top = expenses.categories[0];
      lines.push(`The largest category is ${top.category.replace(/_/g, ' ')} at ${moneyExact(top.amountCents)}.`);
    }
    const largest = [...expenses.expenses].sort((a, b) => b.amountCents - a.amountCents).slice(0, 5);
    if (largest.length > 0) {
      lines.push('');
      lines.push('Largest expenses in this period:');
      for (const expense of largest) {
        lines.push(`• ${expense.description}${expense.vendorName ? ` · ${expense.vendorName}` : ''} · ${moneyExact(expense.amountCents)} · ${expense.spentOn}`);
        citations.push({
          type: 'expense',
          id: expense.id,
          label: expense.description,
          link: '/app/expenses',
          amountCents: expense.amountCents,
        });
        factCount += 1;
      }
    }
    lines.push('');
    lines.push(
      `For context, ${moneyExact(overview.metrics.revenueCents)} in customer payments was collected in the same period.`,
    );
  } else if (intent === 'revenue') {
    lines.push(
      `Collected revenue from customer payments was ${moneyExact(overview.metrics.revenueCents)} from ${from} to ${to}. This is ${changePhrase(overview.metrics.revenueCents, overview.metrics.revenuePreviousCents)}.`,
    );
    lines.push(
      `${moneyExact(revenue.metrics.invoicedCents)} was invoiced in the period. ${moneyExact(revenue.metrics.outstandingCents)} is still outstanding.`,
    );
    const topCustomers = revenue.customers.slice(0, 3);
    if (topCustomers.length > 0) {
      lines.push('');
      lines.push('Top customers by amount billed this period:');
      for (const customer of topCustomers) {
        lines.push(`• ${customer.name} · billed ${moneyExact(customer.billedCents)} · collected ${moneyExact(customer.collectedCents)}`);
        citations.push({
          type: 'customer',
          id: customer.id,
          label: customer.name,
          link: '/app/revenue',
          amountCents: customer.billedCents,
        });
        factCount += 1;
      }
    }
    lines.push('');
    lines.push('Recent monthly collections:');
    for (const month of revenue.trend.slice(-4)) {
      lines.push(`• ${month.label}: ${moneyExact(month.collectedCents)}`);
    }
  } else if (intent === 'vendor') {
    const pricingFindings = overview.topFindings.filter((finding) =>
      ['price_variance', 'pricing_change', 'quantity_variance', 'duplicate_invoice'].includes(finding.ruleId),
    );
    lines.push(
      `MONARCH has ${overview.metrics.openFindings} open audit ${overview.metrics.openFindings === 1 ? 'finding' : 'findings'} for this business. These findings show where a bill does not match its approval trail. They are not fraud claims.`,
    );
    const findingsToShow = pricingFindings.length > 0 ? pricingFindings : overview.topFindings;
    if (findingsToShow.length > 0) {
      lines.push('');
      for (const finding of findingsToShow) {
        lines.push(
          `• ${finding.title}${finding.counterparty ? ` · ${finding.counterparty}` : ''}${finding.differenceCents ? ` · ${moneyExact(Math.abs(finding.differenceCents))} difference` : ''}`,
        );
        citations.push({
          type: 'finding',
          id: finding.id,
          label: finding.title,
          link: `/app/audit?finding=${finding.id}`,
          amountCents: finding.differenceCents,
        });
        factCount += 1;
      }
    } else {
      lines.push('No open price or quantity findings were found. Vendor price checks need a purchase order, contract or approved work record to compare against.');
    }
    if (overview.topFindings.length > 0 && findingsToShow[0]) {
      addInvoiceCitation(
        findingsToShow[0].invoiceId,
        findingsToShow[0].invoiceNumber ? `Invoice ${findingsToShow[0].invoiceNumber}` : 'Invoice',
      );
    }
    if (expenses.insights.length > 0) {
      lines.push('');
      lines.push('Expense checks also suggest:');
      for (const insight of expenses.insights.slice(0, 2)) {
        lines.push(`• ${insight.title}`);
      }
    }
  } else if (intent === 'largest') {
    const largest = [...expenses.expenses].sort((a, b) => b.amountCents - a.amountCents).slice(0, 5);
    lines.push(`The largest expenses recorded from ${from} to ${to}:`);
    if (largest.length === 0) {
      lines.push('No expenses are recorded in this period.');
    }
    for (const expense of largest) {
      lines.push(
        `• ${expense.description}${expense.vendorName ? ` · ${expense.vendorName}` : ''} · ${moneyExact(expense.amountCents)} · ${expense.spentOn}`,
      );
      citations.push({
        type: 'expense',
        id: expense.id,
        label: expense.description,
        link: '/app/expenses',
        amountCents: expense.amountCents,
      });
      factCount += 1;
    }
    lines.push('');
    lines.push(`Total expenses in this period: ${moneyExact(expenses.metrics.totalCents)}.`);
  } else if (intent === 'unusual') {
    lines.push(
      'These are review suggestions from the records. MONARCH does not label a charge as fraud or as unnecessary without your review.',
    );
    lines.push('');
    if (overview.topFindings.length === 0) {
      lines.push('No open audit findings are on this business right now.');
    } else {
      lines.push('Open audit findings:');
      for (const finding of overview.topFindings) {
        lines.push(
          `• ${finding.title}${finding.counterparty ? ` · ${finding.counterparty}` : ''}${finding.differenceCents ? ` · ${moneyExact(Math.abs(finding.differenceCents))} difference` : ''}`,
        );
        citations.push({
          type: 'finding',
          id: finding.id,
          label: finding.title,
          link: `/app/audit?finding=${finding.id}`,
        });
        factCount += 1;
      }
    }
    if (expenses.insights.length > 0) {
      lines.push('');
      lines.push('Expense patterns to check:');
      for (const insight of expenses.insights.slice(0, 4)) {
        lines.push(`• ${insight.title}`);
      }
      factCount += expenses.insights.length;
    }
    if (overview.metrics.lowStockCount > 0) {
      lines.push('');
      lines.push(`${overview.metrics.lowStockCount} inventory ${overview.metrics.lowStockCount === 1 ? 'item is' : 'items are'} at or below the reorder level.`);
    }
  } else if (intent === 'investigate') {
    const priority: Array<{ title: string; detail: string; severity: Severity; link: string; findingId?: string }> = [];
    for (const finding of overview.topFindings) {
      priority.push({
        title: finding.title,
        detail: `${finding.classification.replace(/_/g, ' ')} · ${finding.counterparty ?? 'invoice'}${finding.differenceCents ? ` · ${moneyExact(Math.abs(finding.differenceCents))} difference` : ''}`,
        severity: finding.severity,
        link: `/app/audit?finding=${finding.id}`,
        findingId: finding.id,
      });
    }
    lines.push('Start with these items, in this order:');
    if (priority.length === 0) {
      lines.push('There are no open audit findings. Check overdue invoices and low stock next.');
    } else {
      priority.slice(0, 4).forEach((item, index) => {
        lines.push(`${index + 1}. ${item.title} — ${item.detail}`);
        if (item.findingId) {
          citations.push({ type: 'finding', id: item.findingId, label: item.title, link: item.link });
        }
        factCount += 1;
      });
    }
    if (overview.metrics.overdueCount > 0) {
      lines.push(
        `${priority.length > 0 ? priority.length + 1 : 1}. Review ${overview.metrics.overdueCount} overdue customer ${overview.metrics.overdueCount === 1 ? 'invoice' : 'invoices'} worth ${moneyExact(overview.metrics.overdueCents)}.`,
      );
      for (const invoice of overview.metrics.overdueInvoices.slice(0, 2)) {
        addInvoiceCitation(invoice.id, `${invoice.number} · ${invoice.counterparty}`, invoice.balanceCents);
      }
    }
    if (overview.metrics.lowStockCount > 0) {
      lines.push(`There are ${overview.metrics.lowStockCount} low-stock inventory items.`);
    }
  } else if (intent === 'cash') {
    lines.push(
      `MONARCH does not have a bank account feed, so it cannot show your bank balance or runway. It can show recorded cash movement.`,
    );
    lines.push('');
    lines.push(`From ${from} to ${to}:`);
    lines.push(`• Customer payments collected: ${moneyExact(overview.metrics.revenueCents)}`);
    lines.push(`• Expenses recorded: ${moneyExact(overview.metrics.expensesCents)}`);
    lines.push(`• Net recorded cash movement: ${moneyExact(overview.metrics.netCents)}`);
    lines.push(`• Outstanding customer invoices: ${moneyExact(overview.metrics.outstandingCents)}`);
    lines.push(`• Vendor bills due within 14 days: ${moneyExact(overview.metrics.billsDueCents)}`);
    lines.push('');
    lines.push('These are computed amounts from recorded transactions. They are not estimates of your bank balance.');
  } else if (intent === 'invoices') {
    const paid = invoiceViews.filter((invoice) => invoice.paymentStatus === 'paid' && invoice.direction === 'receivable');
    const open = invoiceViews.filter((invoice) => invoice.direction === 'receivable' && invoice.paymentStatus === 'open');
    const overdue = invoiceViews.filter((invoice) => invoice.direction === 'receivable' && invoice.isOverdue);
    lines.push(
      `Customer invoices: ${paid.length} paid, ${open.length} open and not yet due, ${overdue.length} overdue.`,
    );
    lines.push(
      `Outstanding receivables total ${moneyExact(overview.metrics.outstandingCents)}.`,
    );
    lines.push('');
    const recent = invoiceViews.filter((invoice) => invoice.direction === 'receivable').slice(0, 5);
    for (const invoice of recent) {
      lines.push(
        `• ${invoice.number} · ${invoice.counterpartyName} · ${moneyExact(invoice.totalCents)} · ${invoice.paymentStatus}`,
      );
      addInvoiceCitation(invoice.id, `${invoice.number} · ${invoice.counterpartyName}`, invoice.balanceCents);
      factCount += 1;
    }
  } else {
    lines.push(
      `From ${from} to ${to}, this business collected ${moneyExact(overview.metrics.revenueCents)} and recorded ${moneyExact(overview.metrics.expensesCents)} in expenses. Net recorded cash movement is ${moneyExact(overview.metrics.netCents)}.`,
    );
    lines.push('');
    lines.push(
      `${overview.metrics.overdueCount} customer ${overview.metrics.overdueCount === 1 ? 'invoice is' : 'invoices are'} overdue (${moneyExact(overview.metrics.overdueCents)}). ${overview.metrics.openFindings} audit ${overview.metrics.openFindings === 1 ? 'finding is' : 'findings are'} open.`,
    );
    lines.push('');
    lines.push('You can ask about spending, overdue invoices, vendor price differences, unusual patterns, revenue, or what to investigate first.');
  }

  const content = lines.join('\n').trim();
  const cites = uniqueCitations(citations);
  factCount += 1;

  if (aiConfig().enabled && intent !== 'overdue' && intent !== 'investigate') {
    const factBlock = JSON.stringify({
      period: { from, to },
      collectedRevenueCents: overview.metrics.revenueCents,
      expensesCents: overview.metrics.expensesCents,
      netCents: overview.metrics.netCents,
      outstandingReceivablesCents: overview.metrics.outstandingCents,
      overdueReceivablesCents: overview.metrics.overdueCents,
      openFindings: overview.metrics.openFindings,
      expenseCategories: expenses.categories.slice(0, 6),
      largestExpenses: [...expenses.expenses]
        .sort((a, b) => b.amountCents - a.amountCents)
        .slice(0, 6)
        .map((expense) => ({ description: expense.description, amountCents: expense.amountCents, spentOn: expense.spentOn })),
      openFindingsDetail: overview.topFindings,
    });

    const modelAnswer = await aiChat(
      [
        {
          role: 'system',
          content:
            'You are MONARCH, a careful financial records assistant. Rewrite the supplied verified answer in clear, calm English. Use only facts in the verified answer. Do not add numbers, percentages, predictions, advice, or claims of fraud. Do not say you executed a payment. Keep it under 180 words. Do not use markdown headings.',
        },
        {
          role: 'user',
          content: `QUESTION: ${question}\n\nVERIFIED ANSWER (the only allowed facts):\n${content}\n\nCONTEXT FACTS (for interpretation only, do not add new numbers):\n${factBlock}`,
        },
      ],
      { maxTokens: 400, timeoutMs: 20_000 },
    );

    if (modelAnswer && isGrounded(modelAnswer, content, factBlock)) {
      return {
        content: modelAnswer.trim(),
        citations: cites,
        meta: {
          mode: 'model',
          factCount,
          note: 'Written by the configured model from computed records. Currency amounts were checked against the records.',
          model: aiConfig().model,
        },
      };
    }
  }

  return {
    content,
    citations: cites,
    meta: {
      mode: 'computed',
      factCount,
      note: 'Computed directly from this business’s records. No model was used for these figures.',
    },
  };
}

function isGrounded(modelAnswer: string, verified: string, factBlock: string): boolean {
  if (modelAnswer.length < 40 || modelAnswer.length > 2500) return false;
  if (/fraud|fraudulent|guarantee|definitely illegal/i.test(modelAnswer)) return false;
  const allowedAmounts = new Set<number>();
  const amountMatches = `${verified} ${factBlock}`.matchAll(/\$?\s?([\d,]+(?:\.\d{1,2})?)/g);
  for (const match of amountMatches) {
    const cents = dollarsToCents(match[1] ?? '');
    if (cents !== null) allowedAmounts.add(cents);
  }
  const usedAmounts = [...modelAnswer.matchAll(/\$\s?([\d,]+(?:\.\d{1,2})?)/g)];
  for (const match of usedAmounts) {
    const cents = dollarsToCents(match[1] ?? '');
    if (cents === null || !allowedAmounts.has(cents)) return false;
  }
  return true;
}
