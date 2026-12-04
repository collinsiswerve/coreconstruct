'use client';

import { useState, type ReactNode } from 'react';
import { ArrowDownLeft, ArrowUpRight, BarChart3, ChevronDown, Download, FileText, Link2, Plus, Wallet } from 'lucide-react';
import { dateKey, kes, totals, projectHasBudget, type Project } from '../lib/domain';
import { fullDate } from '../lib/display';
import {
  activeFunding, amountApplied, canManageReceipts, canViewProfit, canViewReceiptLedger,
  confirmedOutflows, forecastNeedsReview, fundingCategories, fundingTotals, openCommitments,
  receiptFundingPosition, receiptTotal, reviewFigures, type FundingTotal,
} from '../lib/project-finance';
import { projectFinancials } from '../lib/suite';
import type { Actor, ClientReceipt, Role, SuiteState } from '../lib/suite-types';
import { SuiteForm, type FormField, type SuiteFormSpec } from './suite-form';
import { Badge } from './ui';
import { isFinanceSample } from '../lib/sample-projects';
import { useWorkspaceRuntime } from './workspace-runtime';

const categories = Object.entries(fundingCategories);
const text = (name: string, label: string): FormField => ({ name, label, required: true });
const date = (name: string, label: string, value = dateKey()): FormField => ({ name, label, type: 'date', value, required: true });
const money = (name: string, label: string, cents = 0): FormField => ({ name, label, type: 'number', min: '0', step: '0.01', value: cents / 100, required: true });
const choice = (name: string, label: string, options: FormField['options']): FormField => ({ name, label, type: 'select', options, required: true });

function Card({ title, amount, detail, icon, signed = false }: { title: string; amount: number | null; detail: string; icon: ReactNode; signed?: boolean }) {
  const tone = signed && amount !== null ? amount < 0 ? 'negative' : amount > 0 ? 'positive' : '' : '';
  return <article className="finance-card" data-tone={tone}>
    <div><span>{title}</span><span className="metric-icon teal">{icon}</span></div>
    <strong className={tone}>{amount === null ? '—' : kes(amount)}</strong>
    <p>{detail}</p>
  </article>;
}

function Panel({ id, title, description, action, children }: { id?: string; title: string; description?: string; action?: ReactNode; children: ReactNode }) {
  return <section id={id} className="panel finance-panel">
    <div className="panel-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>
    {children}
  </section>;
}

function Figures({ rows }: { rows: [string, number | null][] }) {
  return <dl className="finance-figures">{rows.map(([label, amount]) =>
    <div key={label}><dt>{label}</dt><dd>{amount === null ? '—' : kes(amount)}</dd></div>
  )}</dl>;
}

const fundingPercent = new Intl.NumberFormat('en-KE', { style: 'percent', maximumFractionDigits: 1 });

export function SampleProjectComparison({ state, actor, projectId, selectProject }: {
  state: SuiteState; actor: Actor; projectId: string; selectProject: (id: string) => void;
}) {
  const samples = state.projects
    .filter(project => isFinanceSample(project) && (actor.role === 'admin' || actor.projectRoles[project.id] === 'finance'))
    .sort((a, b) => a.contractCents - b.contractCents);
  if (samples.length < 2) return null;

  return <div className="finance-comparison-panel">
    <Panel title="Compare sample projects" description="Select a project to see its finance review and receipts.">
      <div className="table-scroll"><table className="finance-comparison" aria-label="Sample project finance comparison">
        <thead><tr>
          <th scope="col">Sample project</th><th scope="col">Contract value</th><th scope="col">Profit / loss to date</th>
          <th scope="col">Forecast profit / loss</th><th scope="col">Forecast margin</th><th scope="col">Tracked cash</th>
        </tr></thead>
        <tbody>{samples.map(sample => {
          const review = state.suite.finance.reviews[sample.id];
          const figures = review ? reviewFigures(review) : null;
          const forecast = figures?.forecastProfit ?? null;
          const margin = forecast !== null && review?.forecastRevenueCents
            ? fundingPercent.format(forecast / review.forecastRevenueCents) : '—';
          const cash = receiptTotal(state, sample.id) - totals(state, sample.id).cashPaid;
          const contract = projectFinancials(state, sample.id).contract;
          return <tr key={sample.id} data-active={sample.id === projectId}>
            <th scope="row"><button type="button" className="text-button" aria-current={sample.id === projectId ? 'true' : undefined}
              onClick={() => selectProject(sample.id)}>{sample.name}</button></th>
            <td>{kes(contract)}</td>
            <td data-negative={figures !== null && figures.profitToDate < 0}>{figures ? kes(figures.profitToDate) : '—'}</td>
            <td data-negative={forecast !== null && forecast < 0}>{forecast === null ? '—' : kes(forecast)}</td>
            <td data-negative={forecast !== null && forecast < 0}>{margin}</td>
            <td data-negative={cash < 0}>{kes(cash)}</td>
          </tr>;
        })}</tbody>
      </table></div>
    </Panel>
  </div>;
}

function ClientFundsChart({ received, funding }: { received: number; funding: FundingTotal[] }) {
  if (received === 0) {
    return <p className="panel-copy">Record a client receipt to see how the funds are used.</p>;
  }

  const { spentCents, earmarkedCents, unallocatedCents } = receiptFundingPosition(received, funding);
  if (earmarkedCents < 0 || unallocatedCents < 0) {
    return <p className="panel-copy">Review the receipt allocations to reconcile this breakdown.</p>;
  }

  const spentEnd = spentCents / received * 100;
  const earmarkedEnd = (received - unallocatedCents) / received * 100;
  const segments = [
    { key: 'spent', label: 'Linked spending', amount: spentCents },
    { key: 'earmarked', label: 'Still earmarked', amount: earmarkedCents },
    { key: 'unallocated', label: 'Unallocated', amount: unallocatedCents },
  ];

  return <figure className="finance-funds-chart" aria-label="Breakdown of client receipts">
    <div className="finance-funds-ring" style={{ backgroundImage: `conic-gradient(
      var(--finance-funds-spent) 0 ${spentEnd}%,
      var(--finance-funds-earmarked) ${spentEnd}% ${earmarkedEnd}%,
      var(--finance-funds-unallocated) ${earmarkedEnd}% 100%
    )` }}>
      <div className="finance-funds-center"><span>Total received</span><strong>{kes(received)}</strong></div>
    </div>
    <figcaption className="finance-funds-legend">
      <ul>
        {segments.map(({ key, label, amount }) => <li key={key}>
          <span className="finance-funds-swatch" data-funding-segment={key} aria-hidden="true" />
          <span>{label}</span>
          <strong>{kes(amount)}</strong>
          <span className="finance-funds-percent">{fundingPercent.format(amount / received)}</span>
        </li>)}
      </ul>
    </figcaption>
  </figure>;
}

type Props = {
  state: SuiteState;
  project: Project;
  role: Role;
  organizationId: string;
  saving: boolean;
  error: string;
  command: (type: string, payload: Record<string, unknown>, message?: string) => Promise<boolean>;
};

export function ProjectFinance({ state, project, role, organizationId, saving, error, command }: Props) {
  const { href } = useWorkspaceRuntime();
  const [form, setForm] = useState<SuiteFormSpec | null>(null);
  const [expandedReceipts, setExpandedReceipts] = useState<Record<string, boolean>>({});
  const { id: projectId } = project;
  const allowProfit = canViewProfit(role);
  const allowLedger = canViewReceiptLedger(role);
  const manageReceipts = canManageReceipts(role);
  const review = allowProfit ? state.suite.finance.reviews[projectId] : undefined;
  const figures = review ? reviewFigures(review) : null;
  const projectTotals = totals(state, projectId);
  const contract = allowProfit ? projectFinancials(state, projectId).contract : 0;
  const needsReview = review && forecastNeedsReview(state, project, review, contract);
  const received = allowLedger ? receiptTotal(state, projectId) : 0;
  const openingCash = project.opening ?? project.openingCash;
  const openingReceived = openingCash?.clientReceivedCents ?? 0;
  const totalReceived = received + openingReceived;
  const paid = projectTotals.cashPaid;
  const funding = state.projectFunding?.[projectId] ?? fundingTotals(state, projectId);
  const active = allowLedger ? activeFunding(state, projectId) : [];
  const unlinkedSpending = paid - (openingCash?.costsPaidCents ?? 0) - active.reduce((sum, link) => sum + link.amountCents, 0);
  const receipts = state.suite.receipts.filter(receipt => receipt.projectId === projectId).sort((a, b) => b.date.localeCompare(a.date));
  const bills = state.suite.milestones.filter(bill => bill.projectId === projectId && bill.status === 'certified');
  const outflows = allowLedger ? confirmedOutflows(state, projectId) : [];
  const canLoadSample = role === 'admin' && project.demo && !review && !receipts.length
    && !state.suite.milestones.some(bill => bill.projectId === projectId);

  function open(spec: SuiteFormSpec) {
    setForm({ ...spec, payload: { projectId, ...spec.payload } });
  }

  function editReview() {
    open({
      title: 'Record finance review', type: 'finance.review.save', payload: { revision: review?.revision || 0 },
      fields: [
        { ...date('asOf', 'Profit to date cutoff', review?.asOf || dateKey()), max: dateKey() },
        money('earnedRevenue', 'Earned revenue through cutoff · KSh', review?.earnedRevenueCents),
        money('staffCost', 'Additional project staff cost · KSh', review?.staffCostCents),
        money('overhead', 'Allocated overhead through cutoff · KSh', review?.overheadCents),
        money('uncommitted', 'Remaining costs outside open orders · KSh', review?.uncommittedCents),
        ...(project.mode === 'open' ? [money('forecastRevenue', 'Expected reimbursable costs and fee revenue · KSh', review?.forecastRevenueCents ?? 0)] : []),
      ],
      extra: 'Use earned fees or an approved valuation for the cutoff. Enter staff costs and overhead outside the approved costs already recorded. Include future overhead in the remaining estimate.',
      button: 'Save finance review',
    });
  }

  function recordBill() {
    open({
      title: 'Record approved billing item', type: 'finance.bill.record',
      fields: [
        choice('kind', 'Billing type', [{ value: 'fee-invoice', label: 'Fee invoice' }, { value: 'payment-certificate', label: 'Payment certificate' }]),
        text('reference', 'Invoice or certificate reference'), text('title', 'Billing description'),
        money('amount', 'Amount due · KSh'), date('dueDate', 'Payment due date'),
      ],
      button: 'Record billing item',
    });
  }

  function issueReceipt() {
    open({
      title: 'Record client receipt', type: 'receipt.issue',
      fields: [
        text('title', 'Payment description'), money('amount', 'Amount received · KSh'),
        { ...date('date', 'Received on'), max: dateKey() },
        choice('method', 'Payment channel', ['Bank transfer', 'M-Pesa', 'Cheque', 'Cash'].map(value => ({ value, label: value }))),
        text('reference', 'Confirmed transaction reference'),
      ],
      extra: 'Record the confirmed bank, M-Pesa or cash reference. The receipt will be available to apply and allocate after saving.',
      button: 'Issue receipt',
    });
  }

  function editPlan(receipt: ClientReceipt) {
    const plan = state.suite.finance.plans[receipt.id];
    const applicable = bills.filter(bill => bill.amountCents > amountApplied(state, projectId, bill.id, receipt.id));
    open({
      title: 'Apply and allocate ' + receipt.number, type: 'finance.receipt.plan',
      payload: { receiptId: receipt.id, revision: plan?.revision || 0 },
      fields: [
        ...applicable.map(bill => money('bill:' + bill.id, 'Apply to ' + (bill.reference || bill.title) + ' · KSh', plan?.applications.find(row => row.milestoneId === bill.id)?.amountCents)),
        ...categories.map(([category, label]) => money('fund:' + category, 'Earmark for ' + label.toLowerCase() + ' · KSh', plan?.allocations.find(row => row.category === category)?.amountCents)),
      ],
      extra: kes(receipt.amountCents) + ' received. Billing applications settle invoices or certificates. Spending allocations earmark the same funds for project costs.',
      button: 'Save allocations',
    });
  }

  function recordLink(receipt: ClientReceipt) {
    const plan = state.suite.finance.plans[receipt.id];
    const choices = (plan?.allocations || []).map(row => ({
      value: row.category, remaining: row.amountCents - active
        .filter(link => link.receiptId === receipt.id && link.category === row.category)
        .reduce((sum, link) => sum + link.amountCents, 0),
    })).filter(row => row.remaining > 0);
    const eligible = outflows.map(outflow => ({
      ...outflow, remaining: outflow.amountCents - active.filter(link => link.outflowId === outflow.id).reduce((sum, link) => sum + link.amountCents, 0),
    })).filter(row => row.remaining > 0);
    open({
      title: 'Link confirmed spending', type: 'finance.funding.link', payload: { receiptId: receipt.id },
      fields: [
        choice('category', 'Funding category', choices.map(row => ({ value: row.value, label: fundingCategories[row.value] + ' · ' + kes(row.remaining) + ' available' }))),
        choice('outflowId', 'Confirmed outgoing payment', eligible.map(outflow => ({ value: outflow.id, label: outflow.label + ' · ' + outflow.reference + ' · ' + kes(outflow.remaining) + ' unlinked' }))),
        money('amount', 'Amount to link · KSh'),
      ],
      extra: choices.length && eligible.length ? 'Link all or part of an existing confirmed payment to this receipt.' : 'Add an allocation and record an outgoing payment or advance before linking.',
      button: 'Link payment',
    });
  }

  async function submit(type: string, payload: Record<string, unknown>) {
    if (type === 'finance.receipt.plan') {
      const entries = Object.entries(payload);
      payload.applications = entries.filter(([key]) => key.startsWith('bill:')).map(([key, amount]) => ({ milestoneId: key.slice(5), amount }));
      payload.allocations = entries.filter(([key]) => key.startsWith('fund:')).map(([key, amount]) => ({ category: key.slice(5), amount }));
      for (const [key] of entries) if (key.startsWith('bill:') || key.startsWith('fund:')) delete payload[key];
    }
    const saved = await command(type, payload, 'Finance record saved.');
    if (saved) setForm(null);
    return saved;
  }

  const forecastProfit = figures?.forecastProfit ?? null;
  const forecastDetail = forecastProfit === null
    ? review ? 'Enter the agreed contract value.' : 'Record the remaining cost to complete.'
    : forecastProfit < 0 ? 'Forecast loss' : forecastProfit > 0 ? 'Forecast profit' : 'Break-even forecast';
  const profitDetail = figures ? (figures.profitToDate < 0 ? 'Loss' : figures.profitToDate > 0 ? 'Profit' : 'Break-even') + ' through ' + fullDate(review!.asOf) : 'Awaiting finance review';

  return <div className="finance-page">
    {canLoadSample && <div className="notice subtle">
        <span>Load a fictional finance review, certificate and linked receipt into this sample project.</span>
        <button className="btn small" disabled={saving} onClick={() => void command('demo.finance.load', { projectId }, 'Sample finance records loaded.')}>
          Load sample finance records
        </button>
      </div>}
    <section className="finance-cards" aria-label="Project finance summary">
      {allowProfit ? <>
        <Card title="Profit / loss to date" amount={figures?.profitToDate ?? null} detail={profitDetail} signed icon={<BarChart3 size={16} />} />
        <Card title="Forecast profit / loss" amount={figures?.forecastProfit ?? null} detail={forecastDetail} signed icon={<ArrowUpRight size={16} />} />
      </> : role === 'pm' ? <>
        <Card title="Internal allowance" amount={projectHasBudget(project) ? projectFinancials(state, projectId).allowance : null} detail={projectHasBudget(project) ? 'Includes accepted cost variations' : 'Budget not set'} icon={<Wallet size={16} />} />
        <Card title="Approved costs" amount={projectTotals.incurred} detail={project.opening ? 'Includes opening incurred costs' : 'Approved wagebills and expenses'} icon={<BarChart3 size={16} />} />
        <Card title="Open purchase commitments" amount={openCommitments(state, projectId)} detail="Approved orders awaiting invoices" icon={<ArrowUpRight size={16} />} />
      </> : <>
        <Card title="Client cash received" amount={totalReceived} detail={openingReceived ? 'Confirmed receipts and opening payments' : 'Active confirmed receipts'} icon={<ArrowDownLeft size={16} />} />
        <Card title="Cash paid out" amount={paid} detail={openingCash?.costsPaidCents ? 'Includes opening paid costs' : 'Confirmed payments and advances'} icon={<ArrowUpRight size={16} />} />
      </>}
      {allowLedger && <Card title="Tracked cash position" amount={totalReceived - paid} detail={(totalReceived < paid ? 'Cash shortfall' : totalReceived > paid ? 'Cash surplus' : 'Cash balanced') + ' · ' + kes(totalReceived) + ' received · ' + kes(paid) + ' paid out'} signed icon={<Wallet size={16} />} />}
    </section>

    {(allowProfit || allowLedger) && <nav className="finance-jump-links" aria-label="Finance sections">
      {allowLedger && <>
        <a className="btn" href="#finance-receipts">Client receipts <ChevronDown size={14} aria-hidden="true" /></a>
        <a className="btn" href="#finance-billing">Billing register <ChevronDown size={14} aria-hidden="true" /></a>
      </>}
      {allowProfit && <a className="btn" href="#finance-review">Profit and forecast <ChevronDown size={14} aria-hidden="true" /></a>}
    </nav>}
    {allowLedger && <Panel title="Client funds" description={openingReceived ? 'Allocations for individual receipts recorded in CoreConstruct' : 'How recorded client receipts are used'}>
      <ClientFundsChart received={received} funding={funding} />
    </Panel>}

    {allowLedger && <>
      <Panel id="finance-receipts" title="Client receipts"
        action={manageReceipts && <button className="btn primary" onClick={issueReceipt}><Plus size={15} />Record client receipt</button>}>
        {unlinkedSpending > 0 && <div className="finance-notice" data-attention="true"><strong>Unlinked payments</strong> · {kes(unlinkedSpending)} in confirmed spending lacks a receipt funding link.</div>}
        {receipts.map(receipt => {
          const plan = state.suite.finance.plans[receipt.id];
          const links = active.filter(link => link.receiptId === receipt.id);
          const allocated = plan?.allocations.reduce((sum, row) => sum + row.amountCents, 0) || 0;
          const applied = plan?.applications.reduce((sum, row) => sum + row.amountCents, 0) || 0;
          const spent = links.reduce((sum, link) => sum + link.amountCents, 0);
          const expanded = !!expandedReceipts[receipt.id];
          const breakdownId = 'receipt-breakdown-' + receipt.id;
          return <article className="finance-receipt" key={receipt.id}>
            <button type="button" className="finance-receipt-toggle"
              aria-label={(expanded ? 'Hide' : 'View') + ' breakdown for ' + receipt.number}
              aria-expanded={expanded} aria-controls={breakdownId}
              onClick={() => setExpandedReceipts(current => ({ ...current, [receipt.id]: !current[receipt.id] }))}>
              <span><strong>{receipt.number}</strong> · {receipt.title}<small>{fullDate(receipt.date)} · {receipt.method} · {receipt.reference}</small></span>
              <span className="finance-receipt-summary">
                <strong>{kes(receipt.amountCents)}</strong>
                <Badge tone={receipt.voidedAt ? 'red' : allocated === receipt.amountCents ? 'green' : 'amber'}>{receipt.voidedAt ? 'Void' : allocated === receipt.amountCents ? 'Allocated' : kes(receipt.amountCents - allocated) + ' unallocated'}</Badge>
                <span className="finance-receipt-disclosure" aria-hidden="true">{expanded ? 'Hide breakdown' : 'View breakdown'} <ChevronDown size={14} aria-hidden="true" /></span>
              </span>
            </button>
            <div id={breakdownId} className="finance-receipt-body" hidden={!expanded}>
              {receipt.voidedAt ? <p className="muted">{receipt.reason}</p> : <>
                <dl className="receipt-totals">
                  <div><dt>Applied to billing</dt><dd>{kes(applied)}</dd></div>
                  <div><dt>Earmarked</dt><dd>{kes(allocated)}</dd></div>
                  <div><dt>Linked spending</dt><dd>{kes(spent)}</dd></div>
                  <div><dt>Unallocated</dt><dd>{kes(receipt.amountCents - allocated)}</dd></div>
                </dl>
                <section className="receipt-detail-section">
                  <h3>Billing applications</h3>
                  {applied < receipt.amountCents && <p>{kes(receipt.amountCents - applied)} unapplied to client billing</p>}
                  {!!plan?.applications.length && <ul className="finance-lines">{plan.applications.map(row => {
                    const bill = bills.find(item => item.id === row.milestoneId);
                    return <li key={row.milestoneId}><span>{bill?.reference || bill?.title || 'Billing item'}</span><strong>{kes(row.amountCents)} applied</strong></li>;
                  })}</ul>}
                </section>
                {!!plan?.allocations.length && <section className="receipt-detail-section">
                  <h3>Earmarks by category</h3>
                  <p>{kes(allocated - spent)} still earmarked</p>
                  <ul className="finance-lines">{plan.allocations.map(row => <li key={row.category}>
                    <span>{fundingCategories[row.category]}</span><strong>{kes(row.amountCents)}</strong>
                  </li>)}</ul>
                </section>}
                {!!links.length && <section className="receipt-detail-section">
                  <h3>Linked confirmed spending</h3>
                  <ul className="finance-lines">{links.map(link => {
                    const outflow = outflows.find(row => row.id === link.outflowId);
                    return <li key={link.id}><span>{outflow?.label} · {outflow?.reference}<small>{fundingCategories[link.category]}</small></span>
                      <strong>{kes(link.amountCents)}</strong>
                      {manageReceipts && <button className="btn small" onClick={() => open({ title: 'Reverse funding link', type: 'finance.funding.reverse', payload: { linkId: link.id }, fields: [text('reason', 'Reason for reversal')], button: 'Reverse link' })}>Reverse link</button>}
                    </li>;
                  })}</ul>
                </section>}
              </>}
              <div className="row-actions">
                <a className="btn small" href={href('/api/receipts/' + receipt.id + '?org=' + encodeURIComponent(organizationId))} target="_blank" rel="noopener noreferrer"><Download size={13} />Receipt PDF</a>
                {manageReceipts && !receipt.voidedAt && <>
                  <button className="btn small" onClick={() => editPlan(receipt)}>Apply and allocate</button>
                  {!!allocated && <button className="btn small" onClick={() => recordLink(receipt)}><Link2 size={13} />Link spending</button>}
                  <button className="btn small" onClick={() => open({ title: 'Void client receipt', type: 'receipt.void', payload: { receiptId: receipt.id }, fields: [text('reason', 'Reason for voiding')], button: 'Void receipt' })}>Void receipt</button>
                </>}
              </div>
            </div>
          </article>;
        })}
        {!receipts.length && <p className="panel-copy">No client receipts recorded.</p>}
      </Panel>

      <Panel id="finance-billing" title="Client billing register" description={bills.some(bill => bill.opening) ? 'Approved billing and the amount carried forward at cutoff' : 'Approved fee invoices and payment certificates'}
        action={manageReceipts && <button className="btn" onClick={recordBill}><Plus size={15} />Record billing item</button>}>
        {bills.length ? <div className="table-scroll"><table><thead><tr><th scope="col">Billing item</th><th scope="col">Due</th><th scope="col" className="money-column">Billed</th><th scope="col" className="money-column">Receipts applied</th><th scope="col" className="money-column">Balance</th></tr></thead>
          <tbody>{bills.map(bill => {
            const applied = amountApplied(state, projectId, bill.id);
            return <tr key={bill.id}><td>{bill.reference && <strong>{bill.reference} · </strong>}{bill.title}</td><td>{fullDate(bill.dueDate)}</td><td className="money-cell">{kes(bill.amountCents)}</td><td className="money-cell">{kes(applied)}</td><td className="money-cell">{kes(bill.amountCents - applied)}</td></tr>;
          })}</tbody></table></div> : <p className="panel-copy">No approved billing items recorded.</p>}
      </Panel>
    </>}

    {allowProfit && <Panel id="finance-review" title="Profit and forecast review"
      description={review ? 'Profit through ' + fullDate(review.asOf) + ' · Forecast saved ' + fullDate(dateKey(new Date(review.recordedAt))) : 'Record earned revenue, project costs and the remaining estimate.'}
      action={role === 'admin' && <button className="btn primary" onClick={editReview}><FileText size={15} />{review ? 'Update review' : 'Record finance review'}</button>}>
      {review && figures && <>
        {needsReview && <div className="finance-notice"><Badge tone="amber">Review needed</Badge> Costs, commitments or contract value have changed since this review.</div>}
        <div className="finance-review-grid">
          <div><h3>Through {fullDate(review.asOf)}</h3><Figures rows={[
            ['Earned revenue', review.earnedRevenueCents], ['Approved costs through cutoff', review.approvedCostsCents],
            ['Additional project staff cost', review.staffCostCents], ['Allocated overhead', review.overheadCents], ['Total cost to date', figures.costToDate],
          ]} /></div>
          <div><h3>At completion</h3><Figures rows={[
            ['Expected project revenue', review.forecastRevenueCents], ['Approved costs at review', review.forecastApprovedCostsCents],
            ['Additional staff cost and overhead', review.staffCostCents + review.overheadCents],
            ['Open purchase commitments', review.commitmentsCents], ['Remaining costs outside open orders', review.uncommittedCents],
            ['Forecast final cost', figures.forecastCost],
          ]} /></div>
        </div>
      </>}
      {!review && <p className="panel-copy">The principal can save the first review when the valuation and cost estimate are ready.</p>}
    </Panel>}

    <Panel title="Spending by category" description="Earmarked funds and linked confirmed spending">
      {funding.length ? <div className="table-scroll"><table><thead><tr><th scope="col">Category</th><th scope="col" className="money-column">Earmarked</th><th scope="col" className="money-column">Spent</th><th scope="col" className="money-column">Still earmarked</th></tr></thead>
        <tbody>{funding.map(row => <tr key={row.category}><td>{fundingCategories[row.category]}</td><td className="money-cell">{kes(row.amountCents)}</td><td className="money-cell">{kes(row.spentCents)}</td><td className="money-cell">{kes(row.amountCents - row.spentCents)}</td></tr>)}</tbody>
      </table></div> : <p className="panel-copy">Client funds will appear here when Accounts allocates a receipt.</p>}
    </Panel>

    {form && <SuiteForm key={form.title} spec={form} saving={saving} error={error} close={() => setForm(null)} submit={submit} />}
  </div>;
}
