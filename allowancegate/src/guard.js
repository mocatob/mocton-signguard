'use strict';
/**
 * AllowanceGate policy engine (pure, deterministic, no I/O).
 * Decides whether an AI agent's requested action may proceed under a
 * team allowance policy: ALLOW / HOLD (human approval) / DENY.
 * No money moves here; this is a decision gate only.
 */
const DEFAULT_POLICY = Object.freeze({
  dailyCapUsd: 50,
  perActionCapUsd: 10,
  approvalThresholdUsd: 5,
  allowedVendors: ['aws', 'github', 'atlassian', 'openai', 'anthropic'],
  blockedVendors: [],
  highRiskActions: ['payment', 'deploy-production', 'delete', 'external-send', 'credential-change'],
  mediumRiskActions: ['deploy-staging', 'merge', 'invite', 'publish'],
});

function norm(v) { return String(v == null ? '' : v).trim().toLowerCase(); }

function evaluateAgentAction(request, policy, spentTodayUsd) {
  const p = Object.assign({}, DEFAULT_POLICY, policy || {});
  const spent = Number(spentTodayUsd) || 0;
  const req = request || {};
  const agentId = norm(req.agentId);
  const actionType = norm(req.actionType);
  const vendor = norm(req.vendor);
  const amount = Number(req.estimatedCostUsd == null ? 0 : req.estimatedCostUsd);
  const reasons = [];
  let risk = 0;

  if (!agentId) reasons.push('missing agentId');
  if (!actionType) reasons.push('missing actionType');
  if (!Number.isFinite(amount) || amount < 0) reasons.push('estimatedCostUsd must be a non-negative number');
  if (reasons.length) {
    return { decision: 'DENY', riskScore: 100, reasons, remainingTodayUsd: Math.max(0, p.dailyCapUsd - spent), requiresHumanApproval: false };
  }

  const remaining = Math.max(0, p.dailyCapUsd - spent);
  let decision = 'ALLOW';

  if (p.blockedVendors.map(norm).includes(vendor)) {
    decision = 'DENY'; risk += 60; reasons.push(`vendor "${vendor}" is blocklisted`);
  }
  if (amount > p.perActionCapUsd) {
    decision = 'DENY'; risk += 50;
    reasons.push(`$${amount} exceeds per-action cap $${p.perActionCapUsd}`);
  }
  if (amount > remaining) {
    decision = 'DENY'; risk += 50;
    reasons.push(`$${amount} exceeds remaining daily allowance $${remaining.toFixed(2)} of $${p.dailyCapUsd}`);
  }

  if (decision !== 'DENY') {
    if (p.highRiskActions.map(norm).includes(actionType)) {
      decision = 'HOLD'; risk += 45;
      reasons.push(`"${actionType}" is high-risk and always needs a human approver`);
    } else if (p.mediumRiskActions.map(norm).includes(actionType)) {
      risk += 20; reasons.push(`"${actionType}" is medium-risk`);
    }
    if (vendor && !p.allowedVendors.map(norm).includes(vendor)) {
      decision = 'HOLD'; risk += 30;
      reasons.push(`vendor "${vendor}" is not on the allowlist`);
    }
    if (!vendor && amount > 0) {
      decision = 'HOLD'; risk += 15;
      reasons.push('paid action with no named vendor');
    }
    if (amount >= p.approvalThresholdUsd && decision === 'ALLOW') {
      decision = 'HOLD';
      reasons.push(`$${amount} is at/above approval threshold $${p.approvalThresholdUsd}`);
    }
    if (amount > 0) risk += Math.min(25, Math.round((amount / p.perActionCapUsd) * 25));
    if (decision === 'ALLOW' && reasons.length === 0) {
      reasons.push(`within allowance: $${amount} of $${remaining.toFixed(2)} remaining today, vendor allowlisted, action not high-risk`);
    }
  }

  return {
    decision,
    riskScore: Math.min(100, risk),
    reasons,
    agentId, actionType, vendor: vendor || null,
    estimatedCostUsd: amount,
    remainingTodayUsd: Number(remaining.toFixed(2)),
    remainingAfterUsd: decision === 'DENY' ? Number(remaining.toFixed(2)) : Number(Math.max(0, remaining - amount).toFixed(2)),
    requiresHumanApproval: decision === 'HOLD',
  };
}

/**
 * Parse machine-readable agent requests embedded in a Jira issue body, e.g.
 * AGENT-REQUEST agent=deploy-bot action=deploy-production vendor=aws cost=3.50
 */
function parseAgentRequests(text) {
  const out = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = line.match(/AGENT-REQUEST\s+(.*)$/i);
    if (!m) continue;
    const kv = {};
    for (const pair of m[1].matchAll(/(\w+)=([^\s]+)/g)) kv[pair[1].toLowerCase()] = pair[2];
    out.push({
      agentId: kv.agent || '',
      actionType: kv.action || '',
      vendor: kv.vendor || '',
      estimatedCostUsd: kv.cost == null ? 0 : Number(kv.cost),
    });
  }
  return out;
}

function scanIssueText(text, policy, spentTodayUsd) {
  let spent = Number(spentTodayUsd) || 0;
  const verdicts = parseAgentRequests(text).map((req) => {
    const v = evaluateAgentAction(req, policy, spent);
    if (v.decision === 'ALLOW') spent += v.estimatedCostUsd; // only allowed spend consumes allowance
    return v;
  });
  return {
    totalRequests: verdicts.length,
    allow: verdicts.filter((v) => v.decision === 'ALLOW').length,
    hold: verdicts.filter((v) => v.decision === 'HOLD').length,
    deny: verdicts.filter((v) => v.decision === 'DENY').length,
    verdicts,
  };
}

module.exports = { DEFAULT_POLICY, evaluateAgentAction, parseAgentRequests, scanIssueText };
