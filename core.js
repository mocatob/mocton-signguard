// Mocton SignGuard security core. Local demo only: no real wallet, no real signing.
// Guardian threshold + risk scoring + phishing detection + hash-chained audit log.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SignGuard = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SIGNERS = [
    { id: 'owner', name: 'Owner Wallet', role: 'Owner', address: 'parano1d1owner...7f3a' },
    { id: 'guardian', name: 'Guardian Wallet', role: 'Guardian', address: 'parano1d1guard...9c21' },
    { id: 'backup', name: 'Backup Wallet', role: 'Backup guardian', address: 'parano1d1backup...b804' }
  ];

  var DEFAULT_POLICY = {
    baseThreshold: 2,        // signatures required for a normal transaction
    highRiskThreshold: 3,    // signatures required when risk is HIGH
    criticalThreshold: 3,    // signatures required when risk is CRITICAL
    blockCritical: false,    // if true, CRITICAL requests can never be sent
    largeAmount: 1000,       // amount at/above this is flagged
    trustedOrigins: ['parano1d.org', 'hackathon.parano1d.org', 'mocton.agency', 'mocatob.github.io']
  };

  var SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'rb.gy', 'cutt.ly', 'is.gd', 'shorturl.at'];
  var LURE_WORDS = ['airdrop', 'claim', 'free', 'bonus', 'urgent', 'verify now', 'wallet verify',
    'double your', 'giveaway', 'limited time', 'act now', 'seed phrase', 'private key', 'mnemonic'];
  var BRAND_WORDS = ['parano1d', 'mocton', 'binance', 'metamask', 'ledger', 'trustwallet'];

  function hostOf(origin) {
    if (!origin) return '';
    var s = String(origin).trim().toLowerCase();
    s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
    s = s.split('/')[0].split('?')[0].split('#')[0];
    if (s.indexOf('@') !== -1) s = s.split('@').pop();
    s = s.split(':')[0];
    return s;
  }

  function isTrustedHost(host, trusted) {
    return trusted.some(function (t) { return host === t || host.slice(-(t.length + 1)) === '.' + t; });
  }

  // Phishing / drainer heuristics over the request context.
  function detectPhishing(tx, policy) {
    var findings = [];
    var origin = String(tx.origin || '');
    var host = hostOf(origin);
    var trusted = (policy && policy.trustedOrigins) || DEFAULT_POLICY.trustedOrigins;
    var hay = (origin + ' ' + (tx.message || '')).toLowerCase();

    if (origin) {
      if (/^http:\/\//i.test(origin)) {
        findings.push({ code: 'INSECURE_ORIGIN', severity: 'high', points: 20,
          message: 'Request came over plain HTTP, not HTTPS. A real wallet prompt should never do this.' });
      }
      if (host && !isTrustedHost(host, trusted)) {
        var brand = BRAND_WORDS.filter(function (b) { return host.indexOf(b) !== -1; })[0];
        if (brand) {
          findings.push({ code: 'LOOKALIKE_DOMAIN', severity: 'critical', points: 45,
            message: 'Lookalike domain: "' + host + '" imitates "' + brand + '" but is not a trusted origin.' });
        } else {
          findings.push({ code: 'UNKNOWN_ORIGIN', severity: 'medium', points: 15,
            message: 'Unknown origin "' + host + '". It is not on your trusted list.' });
        }
      }
      if (host.indexOf('xn--') !== -1) {
        findings.push({ code: 'PUNYCODE_DOMAIN', severity: 'high', points: 30,
          message: 'Punycode domain "' + host + '" can hide lookalike characters.' });
      }
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
        findings.push({ code: 'IP_ORIGIN', severity: 'high', points: 30,
          message: 'Request origin is a raw IP address (' + host + '), a classic drainer pattern.' });
      }
      if (SHORTENERS.indexOf(host) !== -1) {
        findings.push({ code: 'SHORTENED_LINK', severity: 'high', points: 25,
          message: 'Shortened link origin (' + host + ') hides the real destination site.' });
      }
    } else {
      findings.push({ code: 'NO_ORIGIN', severity: 'medium', points: 10,
        message: 'No origin supplied. SignGuard cannot verify which site asked for this signature.' });
    }

    var lures = LURE_WORDS.filter(function (w) { return hay.indexOf(w) !== -1; });
    if (lures.length) {
      findings.push({ code: 'LURE_LANGUAGE', severity: 'high', points: Math.min(35, 15 + lures.length * 10),
        message: 'Pressure / lure language detected: ' + lures.join(', ') + '. Legitimate prompts do not rush you.' });
    }
    if (/seed phrase|private key|mnemonic/.test(hay)) {
      findings.push({ code: 'SECRET_REQUEST', severity: 'critical', points: 50,
        message: 'This request mentions a seed phrase / private key. Never enter or sign that anywhere.' });
    }
    return findings;
  }

  function analyzeRisk(tx, policy) {
    policy = Object.assign({}, DEFAULT_POLICY, policy || {});
    var findings = detectPhishing(tx, policy);
    var amount = Number(tx.amount) || 0;

    if (tx.type === 'approval' && tx.unlimited) {
      findings.push({ code: 'UNLIMITED_APPROVAL', severity: 'critical', points: 40,
        message: 'Unlimited approval: the spender can drain your entire ' + (tx.token || 'token') + ' balance at any time.' });
    } else if (tx.type === 'approval') {
      findings.push({ code: 'APPROVAL', severity: 'medium', points: 15,
        message: 'Token approval: you are granting spending rights, not sending a payment.' });
    }
    if (tx.type === 'permit') {
      findings.push({ code: 'PERMIT', severity: 'high', points: 30,
        message: 'Permit signature: grants spending rights off-chain, with no visible transaction. A favorite drainer trick.' });
    }
    if (amount >= policy.largeAmount) {
      findings.push({ code: 'LARGE_AMOUNT', severity: 'high', points: 20,
        message: 'Large amount: ' + tx.amount + ' ' + (tx.token || '') + '. Check the destination twice.' });
    } else if (amount >= policy.largeAmount / 4) {
      findings.push({ code: 'MEDIUM_AMOUNT', severity: 'low', points: 8,
        message: 'Above-average amount: ' + tx.amount + ' ' + (tx.token || '') + '.' });
    }
    if (!tx.knownRecipient) {
      findings.push({ code: 'NEW_RECIPIENT', severity: 'medium', points: 15,
        message: 'First time interacting with "' + tx.to + '". It is not in your address book.' });
    }
    if (!tx.to || /^(0x)?0+$/.test(String(tx.to).replace(/[^0-9a-fx]/gi, ''))) {
      findings.push({ code: 'ZERO_ADDRESS', severity: 'critical', points: 45,
        message: 'Destination looks like a zero / empty address. Funds sent there are gone forever.' });
    }

    var score = Math.min(100, findings.reduce(function (a, f) { return a + f.points; }, 0));
    var level = score >= 70 ? 'CRITICAL' : score >= 45 ? 'HIGH' : score >= 20 ? 'MEDIUM' : 'LOW';
    var required = policy.baseThreshold;
    if (level === 'HIGH') required = Math.max(required, policy.highRiskThreshold);
    if (level === 'CRITICAL') required = Math.max(required, policy.criticalThreshold);
    required = Math.min(required, SIGNERS.length);
    var verdict = level === 'CRITICAL' ? 'BLOCK_RECOMMENDED'
      : level === 'HIGH' ? 'GUARDIAN_REQUIRED'
      : level === 'MEDIUM' ? 'REVIEW_CAREFULLY' : 'LOOKS_SAFE';
    return { score: score, level: level, findings: findings, requiredSignatures: required, verdict: verdict };
  }

  function explain(tx, policy) {
    var lines = [];
    if (tx.type === 'transfer') {
      lines.push('Send ' + tx.amount + ' ' + tx.token + ' to ' + tx.to + '.');
      lines.push('Once sent, this cannot be undone.');
    } else if (tx.type === 'approval') {
      lines.push('Allow ' + tx.to + ' to spend your ' + tx.token + '.');
      lines.push(tx.unlimited
        ? 'The allowance is UNLIMITED, not just ' + tx.amount + ' ' + tx.token + '.'
        : 'Allowance cap: ' + tx.amount + ' ' + tx.token + '.');
    } else if (tx.type === 'permit') {
      lines.push('Sign a permit for ' + tx.to + ' worth ' + tx.amount + ' ' + tx.token + '.');
      lines.push('A permit works off-chain, so it is easy to abuse if it leaks.');
    }
    if (tx.origin) lines.push('Requested by: ' + tx.origin);
    var risk = analyzeRisk(tx, policy);
    return { lines: lines, warnings: risk.findings.map(function (f) { return f.message; }),
             risk: risk.level, score: risk.score, findings: risk.findings,
             requiredSignatures: risk.requiredSignatures, verdict: risk.verdict };
  }

  // --- Hash-chained audit log (tamper-evident, demo-grade FNV-1a chain) ---
  function hashString(s) {
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  }
  function createAuditLog() { return []; }
  function appendAudit(log, event) {
    var prev = log.length ? log[log.length - 1].hash : 'genesis';
    var entry = {
      seq: log.length + 1,
      at: event.at || new Date().toISOString(),
      actor: event.actor || 'system',
      action: event.action,
      txId: event.txId || null,
      detail: event.detail || '',
      prev: prev
    };
    entry.hash = hashString([entry.seq, entry.at, entry.actor, entry.action, entry.txId, entry.detail, prev].join('|'));
    log.push(entry);
    return entry;
  }
  function verifyAuditLog(log) {
    var prev = 'genesis';
    for (var i = 0; i < log.length; i++) {
      var e = log[i];
      if (e.prev !== prev) return { ok: false, atSeq: e.seq, reason: 'Broken chain link.' };
      var expect = hashString([e.seq, e.at, e.actor, e.action, e.txId, e.detail, e.prev].join('|'));
      if (expect !== e.hash) return { ok: false, atSeq: e.seq, reason: 'Entry was modified after it was written.' };
      prev = e.hash;
    }
    return { ok: true, entries: log.length };
  }

  function createTx(input, policy, auditLog) {
    if (typeof policy === 'number') policy = { baseThreshold: policy };
    policy = Object.assign({}, DEFAULT_POLICY, policy || {});
    var tx = {
      id: input.id || 'TX-' + Math.random().toString(36).slice(2, 8).toUpperCase(),
      type: input.type || 'transfer',
      to: input.to, amount: String(input.amount), token: input.token || 'NOID',
      unlimited: !!input.unlimited,
      origin: input.origin || '', message: input.message || '',
      knownRecipient: !!input.knownRecipient,
      signatures: [], status: 'draft',
      createdAt: input.createdAt || new Date().toISOString()
    };
    tx.risk = analyzeRisk(tx, policy);
    tx.threshold = tx.risk.requiredSignatures;
    tx.policy = { baseThreshold: policy.baseThreshold, blockCritical: !!policy.blockCritical };
    tx.explanation = explain(tx, policy);
    if (auditLog) appendAudit(auditLog, { actor: 'owner', action: 'TX_CREATED', txId: tx.id,
      detail: tx.type + ' ' + tx.amount + ' ' + tx.token + ' -> ' + tx.to +
              ' | risk ' + tx.risk.level + ' ' + tx.risk.score + '/100 | needs ' + tx.threshold + ' signatures' });
    return tx;
  }

  function sign(tx, signerId, auditLog) {
    if (tx.status === 'sent') return { ok: false, reason: 'Already sent.' };
    if (tx.status === 'rejected') return { ok: false, reason: 'Already rejected by a guardian.' };
    if (tx.policy && tx.policy.blockCritical && tx.risk && tx.risk.level === 'CRITICAL') {
      if (auditLog) appendAudit(auditLog, { actor: signerId, action: 'SIGN_BLOCKED', txId: tx.id,
        detail: 'Policy blocks CRITICAL risk (' + tx.risk.score + '/100).' });
      return { ok: false, blocked: true, reason: 'Blocked by policy: CRITICAL risk score ' + tx.risk.score + '/100.' };
    }
    if (tx.signatures.indexOf(signerId) !== -1) return { ok: false, reason: 'This wallet already signed.' };
    tx.signatures.push(signerId);
    if (tx.signatures.length >= tx.threshold) {
      tx.status = 'sent';
      tx.sentAt = new Date().toISOString();
      tx.txHash = 'demo-' + tx.id.toLowerCase() + '-sent';
    } else {
      tx.status = 'pending';
    }
    if (auditLog) appendAudit(auditLog, { actor: signerId,
      action: tx.status === 'sent' ? 'TX_SENT' : 'SIGNATURE_ADDED', txId: tx.id,
      detail: tx.signatures.length + '/' + tx.threshold + ' signatures, status ' + tx.status });
    return { ok: true, status: tx.status, signatures: tx.signatures.length, threshold: tx.threshold };
  }

  function reject(tx, signerId, auditLog) {
    if (tx.status === 'sent') return { ok: false, reason: 'Already sent, cannot reject.' };
    if (tx.status === 'rejected') return { ok: false, reason: 'Already rejected.' };
    tx.status = 'rejected';
    tx.rejectedBy = signerId;
    if (auditLog) appendAudit(auditLog, { actor: signerId, action: 'TX_REJECTED', txId: tx.id,
      detail: 'Rejected at ' + tx.signatures.length + '/' + tx.threshold + ' signatures. Funds did not move.' });
    return { ok: true, status: tx.status };
  }

  return { SIGNERS: SIGNERS, DEFAULT_POLICY: DEFAULT_POLICY, hostOf: hostOf,
           detectPhishing: detectPhishing, analyzeRisk: analyzeRisk, explain: explain,
           createTx: createTx, sign: sign, reject: reject,
           createAuditLog: createAuditLog, appendAudit: appendAudit, verifyAuditLog: verifyAuditLog };
});
