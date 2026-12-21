# Mocton SignGuard

**A wallet is only as safe as the signature it asks you to approve.**

Mocton SignGuard is a Parano1d hackathon build: every transaction is
explained in plain human language first, then held pending until a
second signature arrives. The owner signs, a guardian wallet co-signs,
and only then is the transaction sent in full. Threshold is custom:
1-of-3, 2-of-3, or 3-of-3.

## Problem

Phishing and drainer sites trick users into signing approvals and
permits they do not understand. One compromised wallet or one blind
signature can empty an account.

## Solution

- Plain-language explanation before signing: destination, amount,
  unlimited approval and permit warnings.
- Guardian co-sign: signature 2 from another wallet, or a custom
  threshold, is required before a transaction is sent.
- Guardian approval page with the same explanation, approve or reject.
- Pending, sent, and rejected states with full history.
- If one wallet leaks, funds stay safe: a single signature cannot move
  anything on its own.

## Demo

Open `index.html`, or run `python3 -m http.server 8765` and visit
`http://localhost:8765`. This is a local demo with demo data only, no
real wallet, no real signature, no real transaction.

Menus: Dashboard Wallet, Create Transaction, Guardian Approval,
History, Threshold Settings.

## Tests

`node test.js` — 6/6 PASS (22 December 2026): one signature stays
pending, two signatures send in full, guardian rejection blocks the
transaction, custom 3-of-3 threshold, duplicate signature rejected,
unlimited approval warning.

## Roadmap, build 1–14 January 2027

Connect `core.js` to the real Parano1d wallet and SDK, replace demo
signatures with builder-wallet signatures, deploy a public demo page,
and record the pending-to-sent and guardian-rejection flows.

---

# Mocton SignGuard — Demo Parano1d

Aplikasi web lokal siap demo. Bukan wallet asli, tidak ada tanda tangan
atau transaksi nyata. Semua data demo di browser (localStorage).

## Jalankan

Buka `index.html` langsung di browser, atau:

```bash
cd ~/workspace/parano1d-signguard-2026-12-22
python3 -m http.server 8765
# buka http://localhost:8765
```

## Menu

1. Dashboard Wallet, saldo demo, aturan signature, jumlah pending dan terkirim, daftar wallet penanda tangan.
2. Buat Transaksi, kirim token, approval spender, permit. Penjelasan bahasa manusia dan peringatan risiko muncul sebelum tanda tangan, termasuk approval unlimited dan permit.
3. Approval Guardian, halaman wallet kedua. Guardian atau backup approve atau tolak, dengan penjelasan yang sama.
4. Riwayat, semua transaksi dengan status pending, sent, rejected.
5. Pengaturan Threshold, custom 1 dari 3, 2 dari 3, atau 3 dari 3.

## Alur demo untuk juri

1. Buat Transaksi, isi 50 NOID, baca penjelasan, klik Tanda tangan 1.
   Status pending, dana belum bergerak.
2. Approval Guardian, klik Approve signature ke-2.
   Status sent, terkirim penuh, hash demo muncul di Riwayat.
3. Ulangi transaksi approval unlimited, peringatan risiko tinggi muncul.
   Di halaman guardian klik Tolak. Status rejected, dana tidak bergerak.
4. Pengaturan Threshold, ganti 3 dari 3. Transaksi berikutnya butuh
   owner, guardian, dan backup.

Inti idenya: wallet utama bocor satu saja dana tetap aman, karena
transaksi baru terkirim penuh sesudah signature tambahan wallet lain.

## Tes

```bash
node test.js
```

Hasil 22 Desember 2026: 6/6 PASS.

- 1 signature = pending, belum terkirim
- 2 signature = sent penuh
- guardian menolak = rejected, tidak terkirim
- custom threshold 3 dari 3
- signature ganda wallet sama ditolak
- approval unlimited dijelaskan dengan warning risiko tinggi

## File

- `index.html` antarmuka aplikasi
- `core.js` logika signature, threshold, penjelasan
- `test.js` tes alur
- `logo.png` logo 512x512, `cover.png` cover 1600x900, sumber SVG flat dua kunci membentuk perisai

## Langkah build berikutnya, 1 sampai 14 Januari

Sambungkan core.js ke wallet dan SDK Parano1d asli, ganti signature
demo dengan signature wallet builder, deploy halaman publik, rekam
video demo alur pending ke sent dan guardian menolak.

## License

The code in this repository is licensed under the [MIT License](LICENSE).

The Mocton name, logo, and brand assets (including `logo.png`, `logo.svg`,
`cover.png`, and `cover.svg`) are not covered by the MIT License and remain
the property of Mocton. Please do not use them to imply endorsement or
affiliation.
