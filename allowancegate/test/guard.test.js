'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { evaluateAgentAction, parseAgentRequests, scanIssueText } = require('../src/guard');

test('small allowlisted api-call is ALLOW', () => {
  const v = evaluateAgentAction({ agentId: 'research-bot', actionType: 'api-call', vendor: 'openai', estimatedCostUsd: 0.4 }, null, 10);
  assert.strictEqual(v.decision, 'ALLOW');
  assert.strictEqual(v.remainingAfterUsd, 39.6);
});

test('high-risk action is HOLD even when cheap', () => {
  const v = evaluateAgentAction({ agentId: 'deploy-bot', actionType: 'deploy-production', vendor: 'aws', estimatedCostUsd: 0.1 }, null, 0);
  assert.strictEqual(v.decision, 'HOLD');
  assert.strictEqual(v.requiresHumanApproval, true);
});

test('payment action is HOLD', () => {
  assert.strictEqual(evaluateAgentAction({ agentId: 'pay-bot', actionType: 'payment', vendor: 'aws', estimatedCostUsd: 1 }, null, 0).decision, 'HOLD');
});

test('unknown vendor is HOLD', () => {
  const v = evaluateAgentAction({ agentId: 'a', actionType: 'api-call', vendor: 'sketchy-vendor', estimatedCostUsd: 0.5 }, null, 0);
  assert.strictEqual(v.decision, 'HOLD');
  assert.ok(v.reasons.join(' ').includes('allowlist'));
});

test('over per-action cap is DENY', () => {
  assert.strictEqual(evaluateAgentAction({ agentId: 'a', actionType: 'api-call', vendor: 'aws', estimatedCostUsd: 25 }, null, 0).decision, 'DENY');
});

test('over remaining daily allowance is DENY', () => {
  const v = evaluateAgentAction({ agentId: 'a', actionType: 'api-call', vendor: 'aws', estimatedCostUsd: 4 }, null, 48);
  assert.strictEqual(v.decision, 'DENY');
  assert.strictEqual(v.remainingTodayUsd, 2);
});

test('at approval threshold is HOLD', () => {
  assert.strictEqual(evaluateAgentAction({ agentId: 'a', actionType: 'api-call', vendor: 'github', estimatedCostUsd: 5 }, null, 0).decision, 'HOLD');
});

test('blocklisted vendor is DENY', () => {
  const v = evaluateAgentAction({ agentId: 'a', actionType: 'api-call', vendor: 'bad', estimatedCostUsd: 0.1 }, { blockedVendors: ['bad'] }, 0);
  assert.strictEqual(v.decision, 'DENY');
});

test('invalid input is DENY, never ALLOW', () => {
  assert.strictEqual(evaluateAgentAction({ agentId: '', actionType: 'api-call', estimatedCostUsd: -1 }, null, 0).decision, 'DENY');
  assert.strictEqual(evaluateAgentAction(null, null, 0).decision, 'DENY');
});

test('free medium-risk merge is ALLOW with risk noted', () => {
  const v = evaluateAgentAction({ agentId: 'a', actionType: 'merge', vendor: 'github', estimatedCostUsd: 0 }, null, 0);
  assert.strictEqual(v.decision, 'ALLOW');
  assert.ok(v.riskScore >= 20);
});

test('parse + scan issue text counts verdicts and only ALLOW consumes budget', () => {
  const text = [
    'Plan for today',
    'AGENT-REQUEST agent=research-bot action=api-call vendor=openai cost=0.40',
    'AGENT-REQUEST agent=deploy-bot action=deploy-production vendor=aws cost=3.50',
    'AGENT-REQUEST agent=pay-bot action=payment vendor=unknown-shop cost=9.00',
    'AGENT-REQUEST agent=big-bot action=api-call vendor=aws cost=99',
  ].join('\n');
  assert.strictEqual(parseAgentRequests(text).length, 4);
  const s = scanIssueText(text, null, 0);
  assert.deepStrictEqual([s.allow, s.hold, s.deny], [1, 2, 1]);
});
