import assert from 'node:assert/strict';
import { test } from 'node:test';
import { command, databaseFixture, moduleLoader, request } from './helpers.mjs';

const fixture = databaseFixture('health-owner');
const load = moduleLoader(fixture);
const api = await load('app/api/workspace/route.ts');
const { dateKey } = await load('lib/domain.ts');
const { companyHealth, healthPeriod } = await load('lib/company-health.ts');

test('persisted project reviews, including their previous cutoffs, reconcile on the principal company dashboard', async () => {
  const owner = 'health-owner', today = dateKey(), previousYear = String(Number(today.slice(0, 4)) - 1);
  fixture.user = { userId: owner, displayName: 'Health principal', email: 'health-owner@example.test' };
  async function post(type, payload) {
    const response = await api.POST(request('/api/workspace', command(type, payload), owner));
    const body = await response.json();
    assert.equal(response.status, 200, JSON.stringify(body)); return body;
  }
  let data = await post('project.create', { name: 'Continuing live project', location: 'Kiambu', budget: '400000', contract: '500000' });
  const firstId = data.state.projects[0].id;
  await post('project.configure', { projectId: firstId, startDate: previousYear + '-01-01', plannedCompletion: String(Number(previousYear) + 2) + '-12-31', estimatedCompletion: String(Number(previousYear) + 2) + '-11-30' });
  await post('finance.review.save', { projectId: firstId, revision: 0, asOf: previousYear + '-12-31', earnedRevenue: '100000', staffCost: '1000', overhead: '1000', uncommitted: '0' });
  data = await post('expense.create', { projectId: firstId, date: today, amount: '20000', category: 'Materials', description: 'Approved shell materials', receiptRef: 'HEALTH-SHELL' });
  await post('expense.approve', { expenseId: data.state.expenses[0].id, overrideReason: 'Principal checked supporting evidence' });
  await post('finance.review.save', { projectId: firstId, revision: 1, asOf: today, earnedRevenue: '250000', staffCost: '3000', overhead: '2000', uncommitted: '0' });
  data = await post('project.create', { name: 'New live project', location: 'Nanyuki', budget: '100000', contract: '110000' });
  const secondId = data.state.projects[1].id;
  data = await post('expense.create', { projectId: secondId, date: today, amount: '5000', category: 'Site costs', description: 'New project establishment', receiptRef: 'HEALTH-SETUP' });
  await post('expense.approve', { expenseId: data.state.expenses.at(-1).id, overrideReason: 'Principal checked the site record' });
  await post('finance.review.save', { projectId: secondId, revision: 0, asOf: today, earnedRevenue: '2000', staffCost: '0', overhead: '0', uncommitted: '0' });
  const response = await api.GET(request('/api/workspace', undefined, owner));
  assert.equal(response.status, 200);
  data = await response.json();
  const yearly = companyHealth(data.state, data.actor, healthPeriod('year', today, today));
  assert.equal(yearly.reviewed, 2); assert.equal(yearly.profit, 12_400_000);
  assert.equal(yearly.earned, 15_200_000); assert.equal(yearly.reviewedCosts, 2_800_000);
  assert.equal(yearly.costs, 2_500_000); assert.equal(yearly.cash.net, 0);
  assert.equal(companyHealth(data.state, data.actor, healthPeriod('all', today, today)).profit, 22_200_000);
});
