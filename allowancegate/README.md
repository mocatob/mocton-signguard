# AllowanceGate

A Rovo agent for Jira that checks AI agent spend and action requests against a
team allowance policy **before** they run, and answers ALLOW, HOLD (human
approval required) or DENY with reasons.

Built for Atlassian Codegeist 2026, category **Apps for Software Teams**,
bonus **Best Agents (Rovo/Assignable agents)**.

## Why

Teams are giving AI agents real tools: deploys, payments, merges, external
messages, paid API calls. Jira is where the work is planned, so the check
belongs in Jira, next to the ticket, with the policy visible to the team.
AllowanceGate is a deterministic gate, not another LLM opinion: the same
request always gets the same verdict, and a HOLD can only be cleared by a
named human.

## What it does

Three Rovo actions (`manifest.yml`, module `rovo:agent`):

1. **evaluate-agent-action** — one request in (agentId, actionType, vendor,
   estimatedCostUsd, spentTodayUsd), verdict out: decision, risk score
   0-100, reasons, remaining allowance.
2. **scan-issue** — reads a Jira issue (`read:jira-work`) and evaluates every
   embedded request line, e.g.
   `AGENT-REQUEST agent=deploy-bot action=deploy-production vendor=aws cost=3.50`
   Only ALLOW verdicts consume the simulated daily budget, in order.
3. **get-allowance-policy** — returns the current policy so the team can see
   the rules the agent is enforcing.

Default policy (`src/guard.js`): $50/day cap, $10 per-action cap, human
approval at $5+, vendor allowlist (aws, github, atlassian, openai, anthropic),
high-risk actions (payment, deploy-production, delete, external-send,
credential-change) always HOLD. Unknown vendor HOLDs. Over-cap DENYs.
Invalid input DENYs, never ALLOWs.

## Try it in 60 seconds

Open `index.html`, tap a preset, Small API call ALLOWs, Production deploy
HOLDs, Over cap payment DENYs. Then in Jira, open Rovo chat, choose
AllowanceGate, and scan an issue with AGENT-REQUEST lines.

Demo video: https://youtu.be/kAKl20nTyGg
Devpost: https://devpost.com/software/allowancegate

## Run the tests / demo (no Atlassian account needed)

```
node --test test/guard.test.js     # policy engine tests
open index.html       # standalone demo of the same rules
```

## Deploy to Forge (free Atlassian developer account)

```
npm install -g @forge/cli@latest
forge login
forge create            # or: forge register, to keep this folder
# put the generated app id into manifest.yml (app.id)
npm install
forge deploy
forge install           # pick your Jira Cloud developer site
forge sharing           # create the installation link for judges
```

Then open Rovo chat in Jira and pick the AllowanceGate agent, or use a
conversation starter such as "Scan a Jira issue for agent requests".

## Honest limitations

- Policy is a code constant in this prototype, not yet editable per project
  or stored in Forge storage; spent-today is passed in, not yet accumulated
  automatically across calls.
- AllowanceGate returns a decision only. It does not execute payments,
  deployments or deletions, and it cannot physically stop an agent that
  ignores the verdict; enforcement wiring is the next step.
- No Forge LLM calls are made, so there is no LLM usage charge.
- Deployed to Forge production and installed on a Jira Cloud site on
  22 Dec 2026. App ID da493390-32bc-4f66-836e-384d700a46af, sharing
  enabled for judges. Not yet Marketplace-listed.

## Contact

mocatobaco@gmail.com, Discord mocatob, Telegram @Sailer85, GitHub mocatob
