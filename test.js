const assert = require('assert');
const SG = require('./core.js');
let pass = 0;
function check(name, fn) { fn(); pass++; console.log('PASS', name); }
const legit = { to: 'parano1d1shop...4d2e', amount: 50, token: 'NOID',
  origin: 'https://hackathon.parano1d.org', message: 'Pay for your order', knownRecipient: true };

check('legit payment scores LOW and needs base 2 signatures', () => {
  const tx = SG.createTx({ id: 'TX-1', ...legit });
  assert.strictEqual(tx.risk.level, 'LOW');
  assert.ok(tx.risk.score < 20);
  assert.strictEqual(tx.threshold, 2);
  assert.strictEqual(tx.risk.verdict, 'LOOKS_SAFE');
});

check('one signature stays pending, funds do not move', () => {
  const tx = SG.createTx({ id: 'TX-2', ...legit });
  assert.strictEqual(SG.sign(tx, 'owner').status, 'pending');
  assert.strictEqual(tx.txHash, undefined);
});

check('guardian second signature sends in full', () => {
  const tx = SG.createTx({ id: 'TX-3', ...legit });
  SG.sign(tx, 'owner');
  assert.strictEqual(SG.sign(tx, 'guardian').status, 'sent');
  assert.ok(tx.txHash.includes('sent'));
});

check('guardian rejection blocks the transaction', () => {
  const tx = SG.createTx({ id: 'TX-4', ...legit });
  SG.sign(tx, 'owner');
  assert.strictEqual(SG.reject(tx, 'guardian').status, 'rejected');
  assert.strictEqual(SG.sign(tx, 'backup').ok, false);
});

check('custom base threshold 3 of 3', () => {
  const tx = SG.createTx({ id: 'TX-5', ...legit }, { baseThreshold: 3 });
  SG.sign(tx, 'owner'); SG.sign(tx, 'guardian');
  assert.strictEqual(tx.status, 'pending');
  SG.sign(tx, 'backup');
  assert.strictEqual(tx.status, 'sent');
});

check('duplicate signature from same wallet is refused', () => {
  const tx = SG.createTx({ id: 'TX-6', ...legit });
  SG.sign(tx, 'owner');
  assert.strictEqual(SG.sign(tx, 'owner').ok, false);
  assert.strictEqual(tx.status, 'pending');
});

check('phishing unlimited approval scores CRITICAL', () => {
  const tx = SG.createTx({ id: 'TX-7', type: 'approval', to: 'unknown-spender...77aa', amount: 10,
    token: 'NOID', unlimited: true, origin: 'https://parano1d-claim-free.example',
    message: 'URGENT claim your free airdrop, verify now' });
  assert.strictEqual(tx.risk.level, 'CRITICAL');
  assert.strictEqual(tx.risk.verdict, 'BLOCK_RECOMMENDED');
  const codes = tx.risk.findings.map(f => f.code);
  assert.ok(codes.includes('LOOKALIKE_DOMAIN'));
  assert.ok(codes.includes('UNLIMITED_APPROVAL'));
  assert.ok(codes.includes('LURE_LANGUAGE'));
  assert.strictEqual(tx.threshold, 3); // escalated above base 2
});

check('HIGH risk escalates threshold to 3 even when base is 1', () => {
  const tx = SG.createTx({ id: 'TX-8', type: 'permit', to: 'drainer...beef', amount: 5000, token: 'NOID',
    origin: 'https://unknown-site.example', message: 'Sign to continue' }, { baseThreshold: 1 });
  assert.ok(['HIGH', 'CRITICAL'].includes(tx.risk.level));
  assert.strictEqual(tx.threshold, 3);
  SG.sign(tx, 'owner'); SG.sign(tx, 'guardian');
  assert.strictEqual(tx.status, 'pending');
});

check('hard-block policy stops CRITICAL requests entirely', () => {
  const audit = SG.createAuditLog();
  const tx = SG.createTx({ id: 'TX-9', type: 'approval', to: 'x-spender', amount: 1, token: 'NOID',
    unlimited: true, origin: 'https://parano1d-claim-free.example',
    message: 'claim free airdrop verify now urgent' }, { blockCritical: true }, audit);
  const r = SG.sign(tx, 'owner', audit);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.blocked, true);
  assert.ok(audit.some(e => e.action === 'SIGN_BLOCKED'));
});

check('phishing detector: http, shortener, IP, punycode origins', () => {
  const codes = o => SG.detectPhishing({ origin: o, message: '' }).map(f => f.code);
  assert.ok(codes('http://example.com').includes('INSECURE_ORIGIN'));
  assert.ok(codes('https://bit.ly/claim').includes('SHORTENED_LINK'));
  assert.ok(codes('https://185.22.1.9/login').includes('IP_ORIGIN'));
  assert.ok(codes('https://xn--paranod-9ua.example').includes('PUNYCODE_DOMAIN'));
  assert.deepStrictEqual(codes('https://hackathon.parano1d.org'), []);
});

check('seed phrase request is CRITICAL on its own', () => {
  const r = SG.analyzeRisk({ type: 'transfer', to: 'someone', amount: 1, token: 'NOID',
    origin: 'https://unknown.example', message: 'Enter your seed phrase to verify', knownRecipient: false });
  assert.ok(r.findings.some(f => f.code === 'SECRET_REQUEST'));
  assert.strictEqual(r.level, 'CRITICAL');
});

check('large amount and new recipient raise the score', () => {
  const small = SG.analyzeRisk({ ...legit, type: 'transfer' });
  const big = SG.analyzeRisk({ type: 'transfer', to: 'new-person', amount: 9000, token: 'NOID',
    origin: 'https://hackathon.parano1d.org', message: '', knownRecipient: false });
  assert.ok(big.score > small.score + 25);
  assert.ok(big.findings.some(f => f.code === 'LARGE_AMOUNT'));
});

check('explanation is plain English with score and verdict', () => {
  const ex = SG.explain({ type: 'approval', to: 'spender', amount: 10, token: 'NOID', unlimited: true,
    origin: 'https://parano1d-claim-free.example', message: 'claim free' });
  assert.ok(ex.lines.join(' ').includes('UNLIMITED'));
  assert.strictEqual(typeof ex.score, 'number');
  assert.ok(ex.requiredSignatures >= 2);
});

check('audit log records create, sign, reject and verifies', () => {
  const audit = SG.createAuditLog();
  const tx = SG.createTx({ id: 'TX-10', ...legit }, {}, audit);
  SG.sign(tx, 'owner', audit);
  SG.reject(tx, 'guardian', audit);
  assert.deepStrictEqual(audit.map(e => e.action), ['TX_CREATED', 'SIGNATURE_ADDED', 'TX_REJECTED']);
  assert.deepStrictEqual(SG.verifyAuditLog(audit), { ok: true, entries: 3 });
});

check('audit log tampering is detected', () => {
  const audit = SG.createAuditLog();
  const tx = SG.createTx({ id: 'TX-11', ...legit }, {}, audit);
  SG.sign(tx, 'owner', audit);
  audit[0].detail = 'transfer 1 NOID (edited)';
  const r = SG.verifyAuditLog(audit);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.atSeq, 1);
});

check('audit chain links each entry to the previous hash', () => {
  const audit = SG.createAuditLog();
  SG.appendAudit(audit, { actor: 'owner', action: 'POLICY_UPDATED', detail: 'base 2/3' });
  SG.appendAudit(audit, { actor: 'guardian', action: 'NOTE', detail: 'checked' });
  assert.strictEqual(audit[1].prev, audit[0].hash);
  assert.strictEqual(SG.verifyAuditLog(audit).ok, true);
});

console.log('\n' + pass + '/' + pass + ' PASS');
