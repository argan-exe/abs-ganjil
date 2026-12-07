/* app.js — logika UI: antrean unggah, pengecekan, dan penyimpanan ke Google Sheet */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // Pembuat elemen DOM (tanpa innerHTML)
  function el(tag, props = {}, kids = []) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k in e) e[k] = v;
      else e.setAttribute(k, v);
    }
    for (const c of [].concat(kids)) if (c) e.append(c);
    return e;
  }

  const items = [];
  let nextId = 1, sedangProses = false, sedangSimpanSemua = false;

  /* ---------- pengaturan ---------- */
  const getUrl = () => (localStorage.getItem('ljk_url') || '').trim();
  const getToken = () => (localStorage.getItem('ljk_token') || '').trim();

  function setInfo(node, teks, ok) {
    node.textContent = teks;
    node.className = 'info ' + (ok ? 'ok' : 'bad');
  }

  function bukaPengaturan(buka) { $('panelPengaturan').hidden = !buka; }

  function simpanPengaturan() {
    const url = $('inUrl').value.trim(), token = $('inToken').value.trim();
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) {
      setInfo($('infoPengaturan'), 'URL harus berupa alamat Web App Apps Script dan berakhiran /exec.', false);
      return false;
    }
    if (!token) { setInfo($('infoPengaturan'), 'Token wajib diisi.', false); return false; }
    localStorage.setItem('ljk_url', url);
    localStorage.setItem('ljk_token', token);
    setInfo($('infoPengaturan'), 'Pengaturan tersimpan di peramban ini.', true);
    return true;
  }

  async function kirim(payload) {
    const url = getUrl(), token = getToken();
    if (!url || !token) { bukaPengaturan(true); throw new Error('Isi URL Web App dan Token di Pengaturan dulu.'); }
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ token }, payload)),
    });
    const teks = await r.text();
    let json;
    try { json = JSON.parse(teks); } catch (e) {
      throw new Error('Respons bukan JSON. Periksa URL (/exec) dan akses Web App "Anyone".');
    }
    if (!json.ok) throw new Error(json.error || 'Gagal menyimpan.');
    return json;
  }

  async function tesKoneksi() {
    if (!simpanPengaturan()) return;
    setInfo($('infoPengaturan'), 'Menguji koneksi…', true);
    try {
      const j = await kirim({ action: 'ping' });
      setInfo($('infoPengaturan'), j.message || 'Koneksi OK.', true);
    } catch (e) { setInfo($('infoPengaturan'), e.message, false); }
  }

  /* ---------- OpenCV ---------- */
  async function muatCV() {
    if (window.cv instanceof Promise) window.cv.then((m) => { window.cv = m; });
    for (let i = 0; i < 600; i++) {
      if (window.cv && window.cv.Mat) return window.cv;
      await sleep(100);
    }
    throw new Error('OpenCV.js gagal dimuat. Periksa koneksi internet lalu muat ulang halaman.');
  }

  /* ---------- dekode gambar ---------- */
  async function dekode(file) {
    const bmp = await createImageBitmap(file);
    const cv2 = document.createElement('canvas');
    cv2.width = bmp.width; cv2.height = bmp.height;
    const ctx = cv2.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bmp, 0, 0);
    const d = ctx.getImageData(0, 0, bmp.width, bmp.height);
    return { bmp, imageData: { data: d.data, width: d.width, height: d.height } };
  }

  /* ---------- antrean ---------- */
  function tambahFile(files) {
    for (const f of files) {
      if (!/^image\/(jpeg|png)$/.test(f.type) && !/\.(jpe?g|png)$/i.test(f.name)) continue;
      const it = { id: nextId++, file: f, status: 'antri', saved: false };
      items.push(it);
      $('daftar').append(el('article', { class: 'kartu', id: 'kartu' + it.id }));
      render(it);
    }
    perbarui();
    jalankan();
  }

  async function jalankan() {
    if (sedangProses) return;
    sedangProses = true;
    try {
      let it;
      while ((it = items.find((i) => i.status === 'antri'))) {
        it.status = 'proses'; render(it);
        $('status').textContent = 'Memproses ' + it.file.name + '…';
        try {
          const cv = await muatCV();
          const { bmp, imageData } = await dekode(it.file);
          it.bmp = bmp;
          it.hasil = LJK.readSheet(cv, imageData);
          it.edit = { nama: it.hasil.nama, kelas: it.hasil.kelas, jawaban: it.hasil.jawaban };
          it.status = 'siap';
        } catch (e) { it.status = 'error'; it.error = e.message || String(e); }
        render(it); perbarui();
        await sleep(0); // beri napas ke UI
      }
    } finally {
      sedangProses = false;
      $('status').textContent = '';
    }
  }

  function perbarui() {
    const total = items.length, tersimpan = items.filter((i) => i.saved).length;
    $('penghitung').textContent = total + ' berkas · ' + tersimpan + ' tersimpan';
    $('btnSimpanSemua').disabled = sedangSimpanSemua || !items.some((i) => i.status === 'siap' && !i.saved);
  }

  /* ---------- pratinjau ---------- */
  function gambarPratinjau(it, canvas) {
    const W = 800, k = W / LJK.W0;
    const bw = it.bmp.width, bh = it.bmp.height;
    const h1277 = bh * LJK.W0 / bw;
    canvas.width = W; canvas.height = Math.round(h1277 * k);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(k, k);
    ctx.translate(LJK.W0 / 2, h1277 / 2);
    ctx.rotate(-it.hasil.debug.skew * Math.PI / 180); // samakan dengan hasil deskew
    ctx.drawImage(it.bmp, -LJK.W0 / 2, -h1277 / 2, LJK.W0, h1277);
    ctx.restore();
    const kotak = (list, warna, s) => {
      ctx.strokeStyle = warna; ctx.lineWidth = 2;
      for (const m of list) ctx.strokeRect((m.x - s / 2) * k, (m.y - s / 2) * k, s * k, s * k);
    };
    kotak(it.hasil.marks.answers, '#16a34a', 24);
    kotak(it.hasil.marks.names, '#2563eb', 20);
    kotak(it.hasil.marks.kelas, '#9333ea', 24);
  }

  /* ---------- kartu hasil ---------- */
  function render(it) {
    const kartu = $('kartu' + it.id);
    if (!kartu) return;
    kartu.replaceChildren();
    const judul = el('h3', { text: it.file.name });

    if (it.status === 'antri' || it.status === 'proses') {
      kartu.append(judul, el('p', { class: 'muted', text: it.status === 'antri' ? 'Menunggu antrean…' : 'Sedang dibaca…' }));
      return;
    }
    if (it.status === 'error') {
      kartu.append(judul,
        el('p', { class: 'galat', text: it.error }),
        el('div', { class: 'aksi' }, [
          el('button', { text: 'Coba lagi', onclick: () => { it.status = 'antri'; render(it); jalankan(); } }),
          el('button', { class: 'sekunder', text: 'Hapus dari daftar', onclick: () => hapus(it) }),
        ]));
      return;
    }

    // status siap / tersimpan
    const canvas = el('canvas', { class: 'pratinjau' });
    const inNama = el('input', { type: 'text', value: it.edit.nama });
    const inKelas = el('input', { type: 'text', value: it.edit.kelas });
    const inJaw = el('input', { type: 'text', value: it.edit.jawaban, maxLength: 40, class: 'mono' });
    const chips = el('div', { class: 'chips' });
    const pesan = el('p', { class: 'info' });
    const btnSimpan = el('button', { text: it.saved ? 'Tersimpan ✓' : 'Simpan ke Sheet', disabled: it.saved });

    const gambarChips = () => {
      chips.replaceChildren();
      const j = it.edit.jawaban.padEnd(40, ' ');
      for (let i = 0; i < 40; i++) {
        const ganda = it.hasil.flags.jawaban.includes(i + 1);
        chips.append(el('span', { class: 'chip' + (ganda ? ' ganda' : ''), text: (i + 1) + ':' + (j[i] === ' ' ? '·' : j[i]) }));
      }
    };
    inNama.addEventListener('input', () => { it.edit.nama = inNama.value; });
    inKelas.addEventListener('input', () => { it.edit.kelas = inKelas.value; });
    inJaw.addEventListener('input', () => {
      const bersih = inJaw.value.toUpperCase().replace(/[^A-E ]/g, '').slice(0, 40);
      inJaw.value = bersih; it.edit.jawaban = bersih; gambarChips();
    });
    btnSimpan.addEventListener('click', async () => {
      btnSimpan.disabled = true; setInfo(pesan, 'Menyimpan…', true);
      try { await simpan(it); render(it); perbarui(); }
      catch (e) { setInfo(pesan, e.message, false); btnSimpan.disabled = false; }
    });

    const kanan = el('div', { class: 'kanan' }, [
      judul,
      el('label', { text: 'Nama' }, inNama),
      el('label', { text: 'Kelas' }, inKelas),
      el('label', { text: 'Jawaban (A–E, spasi = kosong)' }, inJaw),
      chips,
    ]);
    if (it.hasil.warnings.length) {
      kanan.append(el('div', { class: 'peringatan' }, it.hasil.warnings.map((w) => el('div', { text: '⚠ ' + w }))));
    }
    kanan.append(
      el('div', { class: 'aksi' }, [btnSimpan, el('button', { class: 'sekunder', text: 'Hapus dari daftar', onclick: () => hapus(it) })]),
      pesan);
    kartu.append(el('div', { class: 'kiri' }, canvas), kanan);
    gambarPratinjau(it, canvas);
    gambarChips();
    if (it.saved) { inNama.disabled = inKelas.disabled = inJaw.disabled = true; }
  }

  function hapus(it) {
    items.splice(items.indexOf(it), 1);
    const k = $('kartu' + it.id); if (k) k.remove();
    perbarui();
  }

  /* ---------- simpan ---------- */
  async function simpan(it) {
    const nama = it.edit.nama.trim(), kelas = it.edit.kelas.trim();
    if (!nama) throw new Error('Nama tidak boleh kosong.');
    await kirim({ action: 'save', nama, kelas, jawaban: it.edit.jawaban.padEnd(40, ' ').slice(0, 40), sumber: it.file.name });
    it.saved = true; it.status = 'siap';
  }

  async function simpanSemua() {
    const daftar = items.filter((i) => i.status === 'siap' && !i.saved);
    if (!daftar.length) return;
    sedangSimpanSemua = true; perbarui();
    let ok = 0, gagal = 0;
    for (let n = 0; n < daftar.length; n++) {
      $('status').textContent = 'Menyimpan ' + (n + 1) + ' dari ' + daftar.length + '…';
      try { await simpan(daftar[n]); ok++; } catch (e) { gagal++; daftar[n].catatan = e.message; }
      render(daftar[n]);
    }
    sedangSimpanSemua = false;
    $('status').textContent = 'Selesai: ' + ok + ' tersimpan' + (gagal ? ', ' + gagal + ' gagal (simpan manual per kartu).' : '.');
    perbarui();
  }

  /* ---------- inisialisasi ---------- */
  function init() {
    $('inUrl').value = getUrl();
    $('inToken').value = getToken();
    bukaPengaturan(!getUrl() || !getToken());
    $('btnPengaturan').addEventListener('click', () => bukaPengaturan($('panelPengaturan').hidden));
    $('btnSimpanPengaturan').addEventListener('click', simpanPengaturan);
    $('btnTes').addEventListener('click', tesKoneksi);
    $('btnSimpanSemua').addEventListener('click', simpanSemua);

    const zona = $('zona'), input = $('inFile');
    zona.addEventListener('click', () => input.click());
    zona.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', () => { tambahFile(Array.from(input.files)); input.value = ''; });
    ['dragenter', 'dragover'].forEach((ev) => zona.addEventListener(ev, (e) => { e.preventDefault(); zona.classList.add('aktif'); }));
    ['dragleave', 'drop'].forEach((ev) => zona.addEventListener(ev, (e) => { e.preventDefault(); zona.classList.remove('aktif'); }));
    zona.addEventListener('drop', (e) => tambahFile(Array.from(e.dataTransfer.files)));
    perbarui();
  }

  init();
})();
