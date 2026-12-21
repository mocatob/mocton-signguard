const assert = require('assert');
const SG = require('./core.js');
let pass = 0;
function check(name, fn) { fn(); pass++; console.log('PASS', name); }

// 1 signature belum terkirim
check('1 signature = pending, belum terkirim', () => {
  const tx = SG.createTx({ id: 'TX-1', to: 'parano1d1tujuan', amount: 50, token: 'NOID' }, 2);
  const r = SG.sign(tx, 'owner');
  assert.strictEqual(r.status, 'pending');
  assert.strictEqual(tx.status, 'pending');
  assert.strictEqual(tx.txHash, undefined);
});

// 2 signature terkirim penuh
check('2 signature = sent penuh', () => {
  const tx = SG.createTx({ id: 'TX-2', to: 'parano1d1tujuan', amount: 50, token: 'NOID' }, 2);
  SG.sign(tx, 'owner');
  const r = SG.sign(tx, 'guardian');
  assert.strictEqual(r.status, 'sent');
  assert.ok(tx.txHash.includes('sent'));
});

// guardian menolak = gagal
check('guardian menolak = rejected, tidak terkirim', () => {
  const tx = SG.createTx({ id: 'TX-3', to: 'parano1d1jahat', amount: 9999, token: 'NOID' }, 2);
  SG.sign(tx, 'owner');
  const r = SG.reject(tx, 'guardian');
  assert.strictEqual(r.status, 'rejected');
  assert.strictEqual(SG.sign(tx, 'backup').ok, false);
});

// custom threshold 3
check('custom threshold 3 dari 3', () => {
  const tx = SG.createTx({ id: 'TX-4', to: 'x', amount: 1, token: 'NOID' }, 3);
  SG.sign(tx, 'owner'); SG.sign(tx, 'guardian');
  assert.strictEqual(tx.status, 'pending');
  SG.sign(tx, 'backup');
  assert.strictEqual(tx.status, 'sent');
});

// signature ganda ditolak
check('signature ganda wallet sama ditolak', () => {
  const tx = SG.createTx({ id: 'TX-5', to: 'x', amount: 1, token: 'NOID' }, 2);
  SG.sign(tx, 'owner');
  assert.strictEqual(SG.sign(tx, 'owner').ok, false);
  assert.strictEqual(tx.status, 'pending');
});

// penjelasan unlimited approval
check('approval unlimited dijelaskan + warning risiko tinggi', () => {
  const tx = SG.createTx({ id: 'TX-6', type: 'approval', to: 'spender-jahat', amount: 10, token: 'NOID', unlimited: true }, 2);
  assert.strictEqual(tx.explanation.risk, 'TINGGI');
  assert.ok(tx.explanation.lines.join(' ').includes('TANPA BATAS'));
});

console.log('\n' + pass + '/6 PASS');
