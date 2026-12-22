# Devpost story polished, AllowanceGate

## Inspiration
AI agents now hold real tools, deploys, payments, paid APIs, merges and
external messages. Teams need a boring deterministic gate where work is
already planned. Jira holds the ticket and the context, so the allowance
check belongs in Jira, visible to the whole team.

## What it does
AllowanceGate is a Rovo agent for Jira. It evaluates one agent request
against a team allowance policy, $50 per day, $10 per action, human approval
at $5 and above, a vendor allowlist, and high risk rules. It answers ALLOW,
HOLD or DENY with reasons and remaining allowance. It can scan a Jira issue
for AGENT-REQUEST lines and judge each one in order, only ALLOW verdicts
consume the simulated daily budget. It can also read the current policy back
so the team sees the exact rules being enforced.

## How we built it
Atlassian Forge with a rovo agent module, three action modules, Jira REST
through @forge/api, one read scope, and a pure deterministic JavaScript
policy engine. No Forge LLM calls, so verdicts are reproducible and free to
run. Unit tests cover allow, hold, deny, unknown vendor, blocklist, invalid
input and issue scanning, 11 of 11 pass.

## Challenges
Making the verdict trustworthy. Fail closed defaults, invalid input DENYs
and never ALLOWs, high risk actions always HOLD for a named human, and
reasons an approver can act on without reading code.

## Accomplishments
Deployed to Forge production, installed on Jira Cloud, sharing enabled for
judges, demo video published, and a standalone demo page that shows ALLOW,
HOLD and DENY presets in under a minute.

## What we learned
Agent safety UX is mostly policy UX. Caps, allowlists and clear reasons beat
another model opinion.

## What is next
Per project policy in Forge storage, automatic spend accumulation, approval
buttons that write back to the issue, and Marketplace listing.

Built with Atlassian Forge, Rovo, Jira Cloud REST API, JavaScript, Node.js
Video https://youtu.be/kAKl20nTyGg
Repo https://github.com/mocatob/mocton-signguard/tree/allowancegate-deploy/allowancegate
App ID da493390-32bc-4f66-836e-384d700a46af
