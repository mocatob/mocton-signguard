# Mocton SignGuard

**A wallet is only as safe as the signature it asks you to approve.**

Mocton SignGuard is a Parano1d Global Hackathon build (Developer Tools &
Data, accepted). Every signature request is explained in plain English,
scored for phishing and drainer risk, and then held pending until a
guardian wallet co-signs. One leaked wallet cannot move funds on its own.

Project page: https://hackathon.parano1d.org/projects/mocton-signguard-67822661

## Problem

Phishing and drainer sites trick users into signing approvals and
permits they do not understand, from lookalike domains, with urgent
"claim your free airdrop" language. One blind signature can empty an
account, and the wallet prompt rarely explains what is really happening.

## What the build does

- **Plain-English explanation** before anyone signs: what moves, to
  whom, whether the allowance is unlimited, and who requested it.
- **Risk scoring, 0 to 100** with named findings: unlimited approval,
  permit signature, large amount, first-time recipient, zero address.
- **Phishing detection** over the request context: lookalike brand
  domains, unknown origin, plain HTTP, shortened links, raw IP origins,
  punycode domains, lure language, and any request mentioning a seed
  phrase or private key.
- **Guardian co-sign threshold, custom**: base rule 1-of-3, 2-of-3, or
  3-of-3. HIGH and CRITICAL risk automatically escalate the required
  signatures, even if the base rule is 1-of-3.
- **Hard-block policy**: optionally, CRITICAL risk requests cannot be
  sent at all, no matter who signs.
- **Guardian approval page**: the second wallet sees the same
  explanation and risk score, then approves or rejects. Pending, sent,
  and rejected states, with funds never moving before the threshold.
- **Hash-chained audit log**: every create, signature, rejection, policy
  change, and policy block is appended with a link to the previous
  entry's hash. Editing any entry breaks verification.

## Demo

Open `index.html`, or run a local server:

```bash
python3 -m http.server 8765
# visit http://localhost:8765
```

This is a local demo with demo data only: no real wallet, no real
signature, no real transaction. State lives in browser localStorage.

Try the built-in scenarios on the New Transaction page:

1. **Legit payment** scores LOW and needs the base 2 signatures.
2. **Phishing approval** (lookalike domain, unlimited approval, lure
   language) scores CRITICAL and escalates to 3 signatures.
3. **Permit drainer** (HTTP shortener, large permit) scores HIGH or
   CRITICAL. Reject it from Guardian Approval and watch the audit log.

## Tests

```bash
node test.js
```

16/16 PASS (22 December 2026): legit payment LOW risk, one signature
stays pending, guardian co-sign sends in full, guardian rejection
blocks, custom 3-of-3 threshold, duplicate signature refused, phishing
unlimited approval CRITICAL with lookalike-domain finding, HIGH risk
threshold escalation from a 1-of-3 base, hard-block policy, phishing
detector origin cases (HTTP, shortener, IP, punycode, trusted origin
clean), seed-phrase request CRITICAL, large amount and new recipient
scoring, plain-English explanation, audit log recording and
verification, audit tamper detection, audit hash chaining.

## Files

- `index.html` — the app: Dashboard, New Transaction, Guardian
  Approval, Audit Log, Security Policy
- `core.js` — security engine: risk scoring, phishing detection,
  guardian threshold, audit log (works in browser and Node)
- `test.js` — the test suite above
- `logo.png` / `cover.png` — Mocton brand assets, 512x512 and 1600x900

## Roadmap, build 1 to 14 January 2027

Connect `core.js` to the real Parano1d wallet and SDK, replace demo
signatures with builder-wallet signatures, verify request origins from
the wallet prompt itself, deploy a public demo, and record the
phishing-blocked and guardian-approved flows end to end.

## License

The code in this repository is licensed under the [MIT License](LICENSE).

The Mocton name, logo, and brand assets (including `logo.png`, `logo.svg`,
`cover.png`, and `cover.svg`) are not covered by the MIT License and remain
the property of Mocton. Please do not use them to imply endorsement or
affiliation.
