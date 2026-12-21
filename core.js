// Mocton SignGuard demo core logic. No real wallet, no real signing.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SignGuard = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var SIGNERS = [
    { id: 'owner', name: 'Wallet Utama', role: 'Owner', address: 'parano1d1owner...7f3a' },
    { id: 'guardian', name: 'Guardian Wallet', role: 'Guardian', address: 'parano1d1guard...9c21' },
    { id: 'backup', name: 'Backup Wallet', role: 'Guardian cadangan', address: 'parano1d1backup...b804' }
  ];

  function explain(tx) {
    var lines = [], warnings = [];
    if (tx.type === 'transfer') {
      lines.push('Kirim ' + tx.amount + ' ' + tx.token + ' ke ' + tx.to + '.');
      lines.push('Sesudah terkirim, transaksi ini tidak bisa dibatalkan.');
    } else if (tx.type === 'approval') {
      lines.push('Izinkan ' + tx.to + ' memakai token ' + tx.token + ' milikmu.');
      if (tx.unlimited) {
        lines.push('Izinnya TANPA BATAS, bukan hanya ' + tx.amount + ' ' + tx.token + '.');
        warnings.push('Approval unlimited: spender bisa menguras seluruh saldo token ini kapan saja.');
      } else {
        lines.push('Batas izin: ' + tx.amount + ' ' + tx.token + '.');
      }
    } else if (tx.type === 'permit') {
      lines.push('Tanda tangan permit untuk ' + tx.to + ' sebesar ' + tx.amount + ' ' + tx.token + '.');
      lines.push('Permit berlaku tanpa transaksi on-chain, jadi mudah disalahgunakan bila bocor.');
      warnings.push('Permit: periksa spender dan jumlah, tanda tangan ini setara izin memakai token.');
    }
    if (Number(tx.amount) >= 1000) warnings.push('Jumlah besar: ' + tx.amount + ' ' + tx.token + '. Periksa tujuan dua kali.');
    return { lines: lines, warnings: warnings, risk: warnings.length ? 'TINGGI' : 'RENDAH' };
  }

  function createTx(input, threshold) {
    var tx = {
      id: input.id || 'TX-' + Math.random().toString(36).slice(2, 8).toUpperCase(),
      type: input.type || 'transfer',
      to: input.to, amount: String(input.amount), token: input.token || 'NOID',
      unlimited: !!input.unlimited,
      threshold: threshold || 2,
      signatures: [], status: 'draft',
      createdAt: input.createdAt || new Date().toISOString()
    };
    tx.explanation = explain(tx);
    return tx;
  }

  function sign(tx, signerId) {
    if (tx.status === 'sent') return { ok: false, reason: 'Transaksi sudah terkirim.' };
    if (tx.status === 'rejected') return { ok: false, reason: 'Transaksi sudah ditolak guardian.' };
    if (tx.signatures.indexOf(signerId) !== -1) return { ok: false, reason: 'Wallet ini sudah tanda tangan.' };
    tx.signatures.push(signerId);
    if (tx.signatures.length >= tx.threshold) {
      tx.status = 'sent';
      tx.sentAt = new Date().toISOString();
      tx.txHash = 'demo-' + tx.id.toLowerCase() + '-sent';
    } else {
      tx.status = 'pending';
    }
    return { ok: true, status: tx.status, signatures: tx.signatures.length, threshold: tx.threshold };
  }

  function reject(tx, signerId) {
    if (tx.status === 'sent') return { ok: false, reason: 'Transaksi sudah terkirim, tidak bisa ditolak.' };
    tx.status = 'rejected';
    tx.rejectedBy = signerId;
    return { ok: true, status: tx.status };
  }

  return { SIGNERS: SIGNERS, explain: explain, createTx: createTx, sign: sign, reject: reject };
});
