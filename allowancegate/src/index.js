'use strict';
/**
 * Forge entry points for AllowanceGate (Rovo agent actions).
 * @forge/api is required lazily so the pure policy engine stays testable
 * with plain `node --test` outside Forge.
 */
const { DEFAULT_POLICY, evaluateAgentAction, scanIssueText } = require('./guard');

exports.evaluateAgentAction = async (payload) => {
  const input = (payload && payload.input) || payload || {};
  return evaluateAgentAction(
    {
      agentId: input.agentId,
      actionType: input.actionType,
      vendor: input.vendor,
      estimatedCostUsd: input.estimatedCostUsd,
    },
    DEFAULT_POLICY,
    input.spentTodayUsd
  );
};

exports.getAllowancePolicy = async () => ({ policy: DEFAULT_POLICY });

function adfToText(node) {
  if (!node || typeof node !== 'object') return '';
  let text = node.type === 'text' ? node.text || '' : '';
  for (const child of node.content || []) text += adfToText(child) + (child.type === 'paragraph' ? '\n' : '');
  return text;
}

exports.scanIssue = async (payload) => {
  const input = (payload && payload.input) || payload || {};
  const issueKey = String(input.issueKey || '').trim();
  if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(issueKey)) {
    return { error: 'Provide a valid Jira issue key, e.g. OPS-42.' };
  }
  // Lazy require: only available inside the Forge runtime.
  const api = require('@forge/api').default;
  const res = await api.asApp().requestJira(`/rest/api/3/issue/${encodeURIComponent(issueKey)}?fields=summary,description`);
  if (!res.ok) return { error: `Jira returned ${res.status} for ${issueKey}` };
  const issue = await res.json();
  const text = `${issue.fields.summary || ''}\n${adfToText(issue.fields.description)}`;
  return { issueKey, summary: issue.fields.summary || '', ...scanIssueText(text, DEFAULT_POLICY, input.spentTodayUsd) };
};
