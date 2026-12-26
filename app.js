import { connectFirebase, saveToCloud } from './firebase.js';

// --- Daftarkan Manifest PWA Dinamis ---
function registerDynamicPWA() {
  try {
    const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="44" fill="#6A8D5E"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-size="96" fill="#F5F7F1">💍</text></svg>`;
    const iconUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(iconSvg)}`;
    const manifest = {
      name: 'WeddingPlan Dimas & Laily',
      short_name: 'WeddingPlan',
      description: 'Aplikasi Persiapan Pernikahan Offline & Online',
      start_url: '.',
      display: 'standalone',
      background_color: '#F5F7F1',
      theme_color: '#6A8D5E',
      icons: [
        { src: iconUrl, sizes: '192x192', type: 'image/svg+xml', purpose: 'any maskable' },
        { src: iconUrl, sizes: '512x512', type: 'image/svg+xml', purpose: 'any maskable' }
      ]
    };
    const manifestBlob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = URL.createObjectURL(manifestBlob);
    document.head.appendChild(link);
  } catch (e) {
    console.warn('Manifest PWA dinamis dilewati:', e);
  }

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    const swCode = `
      self.addEventListener('install', () => { self.skipWaiting(); });
      self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });
      self.addEventListener('fetch', (e) => {
        if (e.request.method !== 'GET') return;
        e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
      });
    `;
    try {
      const swBlob = new Blob([swCode], { type: 'application/javascript' });
      navigator.serviceWorker.register(URL.createObjectURL(swBlob)).catch(() => {});
    } catch {}
  }
}
registerDynamicPWA();

const STORAGE_KEY = 'weddingplan_dimas_laily_v1';

// Pastikan tema lama dark mode ikut dibersihkan dari penyimpanan browser
localStorage.removeItem('wp_dark_mode');
document.body.classList.remove('dark-mode');

function getRelativeDateISO(offsetDays) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const DEFAULT_VENDORS = [
  { id: 'v-dekor-1', category: 'Dekorasi', name: 'Kembang Roso Decor', price: 18000000, dp: 6000000, paymentStatus: 'Sudah DP', processStatus: 'Sudah Dapat', dueDate: getRelativeDateISO(-3), notes: 'Pelaminan modern krem & sage, akad + resepsi. WA: 0812-3456-7890', updatedBy: 'Laily', updatedAt: '2026-12-20T10:15:00.000Z' },
  { id: 'v-foto-1', category: 'Dokumentasi', name: 'Lensa Cerita Studio', price: 9500000, dp: 9500000, paymentStatus: 'Lunas', processStatus: 'Sudah Dapat', dueDate: getRelativeDateISO(-10), notes: 'Include album kolase, video cinematic 3 menit & drone.', updatedBy: 'Dimas', updatedAt: '2026-12-22T14:30:00.000Z' },
  { id: 'v-mua-1', category: 'MUA / Rias', name: 'Nadia MakeUp Artist', price: 12000000, dp: 3000000, paymentStatus: 'Sudah DP', processStatus: 'Sudah Dapat', dueDate: getRelativeDateISO(2), notes: 'Include rias pengantin + 2 pasang orang tua & busana.', updatedBy: 'Laily', updatedAt: '2026-12-24T09:00:00.000Z' },
  { id: 'v-catering-1', category: 'Catering', name: 'Rasa Nusantara Catering', price: 35000000, dp: 0, paymentStatus: 'Belum Dibayar', processStatus: 'Waiting List', dueDate: getRelativeDateISO(25), notes: 'Estimasi 500 porsi, jadwal test food minggu depan.', updatedBy: 'Dimas', updatedAt: '2026-12-25T16:45:00.000Z' }
];

const DEFAULT_DOCS = [
  { id: 'd-1', stage: '1. Cek & Perbaikan Data (Disdukcapil)', title: 'Cocokkan Nama & Tanggal Lahir (KTP, KK, Akta, Ijazah)', note: 'Pastikan semua ejaan sama persis sebelum daftar nikah.', doneMale: false, doneFemale: false, done: false, by: null },
  { id: 'd-2', stage: '1. Cek & Perbaikan Data (Disdukcapil)', title: 'Perbaikan Salah Ketik di Disdukcapil (Jika Ada)', note: 'Bawa dokumen salah + pembanding asli (Ijazah/Akta). Tanpa sidang jika sekadar salah ketik.', doneMale: false, doneFemale: false, done: false, by: null },
  { id: 'd-3', stage: '2. Pengantar RT / RW', title: 'Surat Pengantar Nikah dari RT & RW (Calon Suami)', note: 'Bawa fotokopi KTP & KK masing-masing.', doneMale: false, doneFemale: false, done: false, by: null },
  { id: 'd-4', stage: '2. Pengantar RT / RW', title: 'Surat Pengantar Nikah dari RT & RW (Calon Istri)', note: 'Bawa fotokopi KTP & KK masing-masing.', doneMale: false, doneFemale: false, done: false, by: null },
  { id: 'd-5', stage: '3. Kelurahan / Desa (N1–N4)', title: 'Formulir N1 (Pengantar Nikah dari Lurah/Kades)', note: 'Diurus di kelurahan sesuai domisili KTP masing-masing.', doneMale: false, doneFemale: false, done: false, by: null },
  { id: 'd-6', stage: '3. Kelurahan / Desa (N1–N4)', title: 'Formulir N2 & N4 (Permohonan & Persetujuan Mempelai)', note: 'Tersedia di kelurahan atau KUA.', doneMale: false, doneFemale: false, done: false, by: null },
  { id: 'd-7', stage: '3. Kelurahan / Desa (N1–N4)', title: 'Formulir N5 (Surat Izin Orang Tua jika usia < 21 th)', note: 'Opsional jika usia calon sudah 21 tahun ke atas.', doneMale: false, doneFemale: false, done: false, by: null },
  { id: 'd-8', stage: '3. Kelurahan / Desa (N1–N4)', title: 'Surat Keterangan Belum Menikah / Akta Cerai / N6', note: 'Sesuai status masing-masing (jejaka/perawan/duda/janda).', doneMale: false, doneFemale: false, done: false, by: null },
  { id: 'd-9', stage: '4. Puskesmas & ELSIMIL', title: 'Cek Kesehatan & Surat Sehat dari Puskesmas', note: 'Catin pria & wanita melakukan pemeriksaan kesehatan.', doneMale: false, doneFemale: false, done: false, by: null },
  { id: 'd-10', stage: '4. Puskesmas & ELSIMIL', title: 'Suntik Imunisasi TT (Calon Pengantin Wanita)', note: 'Simpan kartu imunisasi / bukti suntik TT.', doneMale: false, doneFemale: false, done: false, by: null },
  { id: 'd-11', stage: '4. Puskesmas & ELSIMIL', title: 'Skrining Aplikasi ELSIMIL (BKKBN)', note: 'Download & isi kuesioner kesehatan catin.', doneMale: false, doneFemale: false, done: false, by: null },
  { id: 'd-12', stage: '5. Kecamatan / KUA (Daftar Nikah)', title: 'Surat Rekomendasi / Numpang Nikah KUA Asal', note: 'Wajib jika akad dilakukan di luar kecamatan domisili KTP.', doneMale: false, doneFemale: false, done: false, by: null },
  { id: 'd-13', stage: '5. Kecamatan / KUA (Daftar Nikah)', title: 'Fotokopi KTP, KK, Akta Kelahiran & Ijazah Terakhir', note: 'Siapkan untuk kedua calon pengantin.', doneMale: false, doneFemale: false, done: false, by: null },
  { id: 'd-14', stage: '5. Kecamatan / KUA (Daftar Nikah)', title: 'Fotokopi KTP Wali Nikah & 2 Orang Saksi Nikah', note: 'Sertakan buku nikah orang tua catin wanita jika diminta.', doneMale: false, doneFemale: false, done: false, by: null },
  { id: 'd-15', stage: '5. Kecamatan / KUA (Daftar Nikah)', title: 'Pas Foto Latar Biru (2x3, 3x4, & 4x6)', note: 'Umumnya 2x3 (5 lbr), 3x4 (5 lbr), 4x6 (1-2 lbr) + softfile.', doneMale: false, doneFemale: false, done: false, by: null },
  { id: 'd-16', stage: '5. Kecamatan / KUA (Daftar Nikah)', title: 'Daftar Online di SIMKAH & Serahkan ke KUA', note: 'Maksimal 10 hari kerja sebelum akad. Biaya Rp0 di KUA / Rp600rb di luar KUA.', doneMale: false, doneFemale: false, done: false, by: null }
];

const DEFAULT_STATE = {
  weddingDate: '2027-12-20',
  balance: 28500000,
  vendors: DEFAULT_VENDORS,
  docs: DEFAULT_DOCS,
  notifications: [{ id: 'n-1', type: 'activity', message: 'Menambahkan vendor Catering "Rasa Nusantara Catering" (Waiting List)', by: 'Dimas', time: '2026-12-25T16:45:00.000Z' }],
  unreadNotif: 0
};

let appState = loadLocalState();
let currentUser = localStorage.getItem('wp_current_user') || null;
let countdownInterval = null;

function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_STATE,
        ...parsed,
        vendors: Array.isArray(parsed.vendors) ? parsed.vendors : DEFAULT_VENDORS,
        docs: Array.isArray(parsed.docs) && parsed.docs.length > 0 ? parsed.docs : DEFAULT_DOCS,
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : DEFAULT_STATE.notifications
      };
    }
  } catch (e) { console.warn('Gagal membaca localStorage:', e); }
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

function saveLocalState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appState)); } catch (e) { console.warn(e); }
}

function persistState() {
  saveLocalState();
  saveToCloud(appState);
}

function formatRupiah(num) {
  return 'Rp ' + (Number(num) || 0).toLocaleString('id-ID');
}

function formatDateIndo(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr + 'T00:00:00');
  return isNaN(d.getTime()) ? dateStr : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function timeAgo(iso) {
  if (!iso) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Baru saja';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min} mnt lalu`;
  const hr = Math.floor(min / 60);
  return hr < 24 ? `${hr} jam lalu` : `${Math.floor(hr / 24)} hari lalu`;
}

function showToast(msg, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  const bg = type === 'error' ? 'bg-red-600' : type === 'info' ? 'bg-charcoal' : 'bg-sage';
  el.className = `${bg} text-white text-xs font-semibold px-4 py-3 rounded-2xl shadow-lg flex items-center gap-2 pointer-events-auto fade-in`;
  el.innerHTML = `<i class="fa-solid ${type === 'error' ? 'fa-circle-exclamation' : type === 'info' ? 'fa-circle-info' : 'fa-circle-check'}"></i><span>${msg}</span>`;
  container.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 0.25s ease'; setTimeout(() => el.remove(), 250); }, 3000);
}

function getVendorDueInfo(v) {
  const price = Number(v.price) || 0;
  const dp = v.paymentStatus === 'Lunas' ? price : (Number(v.dp) || 0);
  const remaining = Math.max(0, price - dp);
  if (remaining <= 0 || v.paymentStatus === 'Lunas') return { status: 'PAID', daysDiff: null, remaining: 0, isUrgent: false };
  if (!v.dueDate) return { status: 'NO_DATE', daysDiff: null, remaining, isUrgent: false };
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const due = new Date(v.dueDate + 'T00:00:00');
  const daysDiff = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (daysDiff < 0) return { status: 'OVERDUE', daysDiff, remaining, isUrgent: true };
  if (daysDiff === 0) return { status: 'DUE_TODAY', daysDiff: 0, remaining, isUrgent: true };
  if (daysDiff <= 7) return { status: 'DUE_7', daysDiff, remaining, isUrgent: true };
  if (daysDiff <= 14) return { status: 'DUE_14', daysDiff, remaining, isUrgent: true };
  return { status: 'SAFE', daysDiff, remaining, isUrgent: false };
}

function getDaysUntilWedding() {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.round((new Date(appState.weddingDate + 'T00:00:00').getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function getWaitingListInfo(v) {
  if (v.processStatus !== 'Waiting List') return { status: 'DECIDED', daysToWedding: null, isUrgent: false };
  const daysToWedding = getDaysUntilWedding();
  if (daysToWedding >= 0 && daysToWedding <= 14) return { status: 'WL_14', daysToWedding, isUrgent: true };
  if (daysToWedding > 14 && daysToWedding <= 30) return { status: 'WL_30', daysToWedding, isUrgent: true };
  if (daysToWedding > 30 && daysToWedding <= 60) return { status: 'WL_60', daysToWedding, isUrgent: true };
  return { status: 'WL_SAFE', daysToWedding, isUrgent: false };
}

function checkDueBillsAndNotify() {
  const todayKey = getRelativeDateISO(0);
  let addedToBell = false;

  const urgentVendors = (appState.vendors || []).map(v => ({ vendor: v, due: getVendorDueInfo(v) })).filter(item => item.due.isUrgent);
  const banner = document.getElementById('due-alert-banner');
  if (urgentVendors.length === 0) banner.classList.add('hidden');
  else {
    const totalUrgentRemaining = urgentVendors.reduce((acc, item) => acc + item.due.remaining, 0);
    const overdueCount = urgentVendors.filter(item => item.due.status === 'OVERDUE').length;
    const todayCount = urgentVendors.filter(item => item.due.status === 'DUE_TODAY').length;
    const h7Count = urgentVendors.filter(item => item.due.status === 'DUE_7').length;
    banner.classList.remove('hidden');
    const titleEl = document.getElementById('due-alert-title');
    if (overdueCount > 0) titleEl.textContent = `${urgentVendors.length} Tagihan Perlu Dibayar (${overdueCount} Terlambat!)`;
    else if (todayCount > 0) titleEl.textContent = `${urgentVendors.length} Tagihan Jatuh Tempo Hari Ini!`;
    else if (h7Count > 0) titleEl.textContent = `${urgentVendors.length} Tagihan Pelunasan H-7 (1 Minggu Lagi)`;
    else titleEl.textContent = `${urgentVendors.length} Tagihan Pelunasan H-14 (2 Minggu Lagi)`;
    document.getElementById('due-alert-desc').textContent = `Total sisa kurang bayar: ${formatRupiah(totalUrgentRemaining)}.`;

    urgentVendors.forEach(({ vendor, due }) => {
      const notifId = `due-${vendor.id}-${due.status}-${todayKey}`;
      if (!(appState.notifications || []).some(n => n.id === notifId)) {
        const label = due.status === 'OVERDUE' ? `TERLAMBAT ${Math.abs(due.daysDiff)} hari!` : due.status === 'DUE_TODAY' ? 'Jatuh tempo HARI INI!' : due.status === 'DUE_7' ? 'H-7 Pelunasan (1 minggu lagi).' : 'H-14 Pelunasan (2 minggu lagi).';
        appState.notifications.unshift({ id: notifId, type: 'due', status: due.status, message: `Tagihan "${vendor.name}" (${vendor.category}) sisa ${formatRupiah(due.remaining)} — ${label}`, by: 'Pengingat Pelunasan', time: new Date().toISOString() });
        appState.unreadNotif = (appState.unreadNotif || 0) + 1;
        addedToBell = true;
      }
    });
  }

  const urgentWaiting = (appState.vendors || []).map(v => ({ vendor: v, wl: getWaitingListInfo(v) })).filter(item => item.wl.isUrgent);
  const wlBanner = document.getElementById('wl-alert-banner');
  if (urgentWaiting.length === 0) wlBanner.classList.add('hidden');
  else {
    wlBanner.classList.remove('hidden');
    const daysLeft = urgentWaiting[0].wl.daysToWedding;
    const wlStatus = urgentWaiting[0].wl.status;
    document.getElementById('wl-alert-title').textContent = wlStatus === 'WL_14' ? `H-2 Minggu Hari H: ${urgentWaiting.length} Vendor Belum Dipilih!` : wlStatus === 'WL_30' ? `H-1 Bulan Hari H: ${urgentWaiting.length} Vendor Waiting List` : `H-2 Bulan Hari H: ${urgentWaiting.length} Vendor Waiting List`;
    document.getElementById('wl-alert-desc').textContent = `Tersisa ${daysLeft} hari menuju Hari H. Segera tentukan vendor agar jadwal tetap aman.`;
  }

  if (addedToBell) {
    if (appState.notifications.length > 50) appState.notifications = appState.notifications.slice(0, 50);
    saveLocalState();
  }
}

function pushNotification(message, triggerBrowser = true) {
  const newNotif = { id: 'n-' + Date.now(), type: 'activity', message, by: currentUser || 'Pasangan', time: new Date().toISOString() };
  appState.notifications.unshift(newNotif);
  if (appState.notifications.length > 30) appState.notifications.pop();
  appState.unreadNotif = (appState.unreadNotif || 0) + 1;
  if (triggerBrowser && 'Notification' in window && Notification.permission === 'granted') {
    try { new Notification('WeddingPlan Dimas & Laily', { body: `${newNotif.by}: ${newNotif.message}` }); } catch {}
  }
}

function updateOnlineStatus() {
  const badge = document.getElementById('online-badge');
  if (navigator.onLine) {
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-sage"></span> Online`;
    badge.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sage-light text-sage';
  } else {
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Offline`;
    badge.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700';
  }
}
window.addEventListener('online', () => { updateOnlineStatus(); showToast('Kembali online! Data otomatis disinkronkan.', 'info'); });
window.addEventListener('offline', () => { updateOnlineStatus(); showToast('Mode Offline aktif. Data tetap aman tersimpan di HP.', 'info'); });

function startCountdown() {
  if (countdownInterval) clearInterval(countdownInterval);
  const tick = () => {
    const diff = Math.max(0, new Date(appState.weddingDate + 'T08:00:00').getTime() - Date.now());
    document.getElementById('cd-days').textContent = Math.floor(diff / (1000 * 60 * 60 * 24));
    document.getElementById('cd-hours').textContent = String(Math.floor((diff / (1000 * 60 * 60)) % 24)).padStart(2, '0');
    document.getElementById('cd-minutes').textContent = String(Math.floor((diff / (1000 * 60)) % 60)).padStart(2, '0');
    document.getElementById('cd-seconds').textContent = String(Math.floor((diff / 1000) % 60)).padStart(2, '0');
  };
  document.getElementById('wedding-date-display').textContent = formatDateIndo(appState.weddingDate);
  tick();
  countdownInterval = setInterval(tick, 1000);
}

function renderDashboard() {
  const vendors = appState.vendors || [];
  let totalBudget = 0, totalPaid = 0, totalLunas = 0, countLunas = 0, totalDp = 0, countDp = 0, totalRemaining = 0, countReady = 0;

  vendors.forEach(v => {
    const price = Number(v.price) || 0;
    const dp = v.paymentStatus === 'Lunas' ? price : (Number(v.dp) || 0);
    const rem = Math.max(0, price - dp);
    totalBudget += price; totalPaid += dp; totalRemaining += rem;
    if (v.paymentStatus === 'Lunas') { totalLunas += price; countLunas++; }
    else if (v.paymentStatus === 'Sudah DP') { totalDp += dp; countDp++; }
    if (v.processStatus === 'Sudah Dapat') countReady++;
  });

  document.getElementById('current-balance-display').textContent = formatRupiah(appState.balance);
  const coverPct = totalRemaining > 0 ? Math.min(100, Math.round((appState.balance / totalRemaining) * 100)) : 100;
  document.getElementById('balance-hint').textContent = totalRemaining > 0 ? `Mencukupi ${coverPct}% dari sisa kurang bayar saat ini.` : 'Semua tagihan sudah lunas!';

  document.getElementById('sum-paid-full').textContent = formatRupiah(totalLunas);
  document.getElementById('count-paid-full').textContent = `${countLunas} vendor lunas`;
  document.getElementById('sum-dp').textContent = formatRupiah(totalDp);
  document.getElementById('count-dp').textContent = `${countDp} vendor sudah DP`;
  document.getElementById('sum-remaining').textContent = formatRupiah(totalRemaining);
  document.getElementById('sum-total-budget').textContent = `Total: ${formatRupiah(totalBudget)}`;

  const readyPct = vendors.length > 0 ? Math.round((countReady / vendors.length) * 100) : 0;
  document.getElementById('pct-readiness-label').textContent = `${readyPct}%`;
  document.getElementById('bar-readiness-done').style.width = `${readyPct}%`;
  document.getElementById('text-readiness-done').textContent = `${readyPct}% Selesai (${countReady} vendor)`;
  document.getElementById('text-readiness-pending').textContent = `${100 - readyPct}% Belum (${vendors.length - countReady})`;

  const payPct = totalBudget > 0 ? Math.round((totalPaid / totalBudget) * 100) : 0;
  document.getElementById('pct-payment-label').textContent = `${payPct}%`;
  document.getElementById('bar-payment-done').style.width = `${payPct}%`;
  document.getElementById('text-payment-done').textContent = `${payPct}% Terbayar`;
  document.getElementById('text-payment-pending').textContent = `${100 - payPct}% Belum`;

  const recentEl = document.getElementById('recent-activity-list');
  const items = (appState.notifications || []).slice(0, 3);
  recentEl.innerHTML = items.length === 0 ? `<p class="text-xs text-stone-400 text-center py-3">Belum ada aktivitas terbaru.</p>` : items.map(n => `
    <div class="flex items-start gap-3 p-2.5 rounded-2xl bg-cream/60">
      <div class="w-7 h-7 rounded-full bg-rosegold/15 text-rosegold flex items-center justify-center text-[11px] font-bold shrink-0">${(n.by || 'P')[0].toUpperCase()}</div>
      <div class="flex-1 min-w-0">
        <p class="text-xs text-charcoal leading-snug"><span class="font-semibold">${n.by}</span> ${n.message}</p>
        <span class="text-[10px] text-stone-400">${timeAgo(n.time)}</span>
      </div>
    </div>`).join('');

  const badge = document.getElementById('notif-badge');
  if (appState.unreadNotif > 0) { badge.textContent = appState.unreadNotif > 9 ? '9+' : appState.unreadNotif; badge.classList.remove('hidden'); }
  else badge.classList.add('hidden');
}

function renderVendors() {
  const container = document.getElementById('vendor-list-container');
  const q = document.getElementById('search-vendor-input').value.trim().toLowerCase();
  const cat = document.getElementById('filter-category').value;
  const proc = document.getElementById('filter-process').value;
  const pay = document.getElementById('filter-payment').value;

  const filtered = (appState.vendors || []).filter(v => {
    const matchQ = !q || v.name.toLowerCase().includes(q) || v.category.toLowerCase().includes(q);
    const matchCat = cat === 'ALL' || v.category === cat;
    const matchProc = proc === 'ALL' || v.processStatus === proc;
    const matchPay = pay === 'ALL' || (pay === 'DUE_SOON' ? getVendorDueInfo(v).isUrgent : v.paymentStatus === pay);
    return matchQ && matchCat && matchProc && matchPay;
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="glass-card rounded-3xl p-8 text-center"><div class="w-12 h-12 mx-auto rounded-2xl bg-cream-dark text-stone-400 flex items-center justify-center mb-3"><i class="fa-solid fa-store-slash text-lg"></i></div><p class="text-sm font-semibold text-charcoal">Tidak ada vendor ditemukan</p></div>`;
    return;
  }

  container.innerHTML = filtered.map(v => {
    const price = Number(v.price) || 0;
    const dp = v.paymentStatus === 'Lunas' ? price : (Number(v.dp) || 0);
    const remaining = Math.max(0, price - dp);
    const dueInfo = getVendorDueInfo(v);
    const wlInfo = getWaitingListInfo(v);
    const payBadgeClass = v.paymentStatus === 'Lunas' ? 'bg-sage-light text-sage' : v.paymentStatus === 'Sudah DP' ? 'bg-gold-light/50 text-amber-800' : 'bg-[#FDEBED] text-[#D1495B]';
    const procBadgeClass = v.processStatus === 'Sudah Dapat' ? 'bg-rosegold/10 text-rosegold' : 'bg-stone-200/70 text-stone-600';

    let dueBadgeHtml = '';
    if (dueInfo.status === 'OVERDUE') dueBadgeHtml = `<span class="px-2 py-0.5 rounded-lg bg-[#D1495B] text-white text-[10px] font-bold animate-pulse">TERLAMBAT ${Math.abs(dueInfo.daysDiff)} Hari</span>`;
    else if (dueInfo.status === 'DUE_TODAY') dueBadgeHtml = `<span class="px-2 py-0.5 rounded-lg bg-[#E05263] text-white text-[10px] font-bold">Jatuh Tempo HARI INI</span>`;
    else if (dueInfo.status === 'DUE_7') dueBadgeHtml = `<span class="px-2 py-0.5 rounded-lg bg-[#FDF0F3] text-[#D1495B] text-[10px] font-bold">H-7 Pelunasan</span>`;
    else if (dueInfo.status === 'DUE_14') dueBadgeHtml = `<span class="px-2 py-0.5 rounded-lg bg-[#FDF0F3] text-[#C05269] text-[10px] font-bold">H-14 Pelunasan</span>`;

    return `
      <div class="glass-card rounded-3xl p-4 shadow-card hover:shadow-soft transition">
        <div class="flex items-start justify-between gap-2 mb-2.5">
          <div>
            <div class="flex flex-wrap items-center gap-1.5 mb-1">
              <span class="px-2 py-0.5 rounded-lg bg-cream-dark text-stone-600 text-[10px] font-semibold">${v.category}</span>
              <span class="px-2 py-0.5 rounded-lg ${procBadgeClass} text-[10px] font-semibold">${v.processStatus}</span>
              <span class="px-2 py-0.5 rounded-lg ${payBadgeClass} text-[10px] font-semibold">${v.paymentStatus}</span>
              ${dueBadgeHtml}
            </div>
            <h3 class="font-bold text-charcoal text-base leading-snug">${v.name}</h3>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button onclick="editVendor('${v.id}')" class="w-8 h-8 rounded-xl bg-cream-dark text-stone-600 hover:text-rosegold flex items-center justify-center"><i class="fa-solid fa-pen text-xs"></i></button>
            <button onclick="deleteVendor('${v.id}')" class="w-8 h-8 rounded-xl bg-cream-dark text-stone-600 hover:text-red-500 flex items-center justify-center"><i class="fa-solid fa-trash text-xs"></i></button>
          </div>
        </div>
        <div class="grid grid-cols-3 gap-2 bg-cream/60 rounded-2xl p-2.5 text-center my-2.5">
          <div><div class="text-[10px] text-stone-400">Harga Total</div><div class="text-xs font-bold text-charcoal">${formatRupiah(price)}</div></div>
          <div><div class="text-[10px] text-stone-400">DP Dibayar</div><div class="text-xs font-bold text-sage">${formatRupiah(dp)}</div></div>
          <div><div class="text-[10px] text-stone-400">Kurang Bayar</div><div class="text-xs font-bold ${remaining > 0 ? 'text-[#D1495B]' : 'text-sage'}">${formatRupiah(remaining)}</div></div>
        </div>
        ${v.notes ? `<p class="text-[11px] text-stone-500 bg-cream/40 rounded-xl px-3 py-2 mb-2.5">${v.notes}</p>` : ''}
        <div class="flex items-center justify-between text-[10px] text-stone-400 pt-2 border-t border-stone-100">
          <span>Diinput oleh: <strong class="text-stone-600">${v.updatedBy || 'Pasangan'}</strong></span>
          <span>${timeAgo(v.updatedAt)}</span>
        </div>
      </div>`;
  }).join('');
}

function renderNotifications() {
  const container = document.getElementById('notif-list-container');
  const items = appState.notifications || [];
  container.innerHTML = items.length === 0 ? `<p class="text-xs text-stone-400 text-center py-6">Belum ada notifikasi.</p>` : items.map(n => `
    <div class="flex items-start gap-3 p-3 rounded-2xl bg-cream/60">
      <div class="w-8 h-8 rounded-full bg-rosegold/15 text-rosegold flex items-center justify-center text-xs shrink-0"><i class="fa-regular fa-user"></i></div>
      <div class="flex-1 min-w-0">
        <p class="text-xs text-charcoal leading-snug"><span class="font-semibold">${n.by || 'Pasangan'}</span> ${n.message}</p>
        <span class="text-[10px] text-stone-400 mt-0.5 block">${timeAgo(n.time)}</span>
      </div>
    </div>`).join('');
}

function renderDocs() {
  const container = document.getElementById('docs-list-container');
  const docs = appState.docs || [];

  // Hitung total ceklis terpisah (Laki-laki + Perempuan)
  const totalSlots = docs.length * 2;
  let doneSlots = 0;
  docs.forEach(d => {
    const isMaleDone = d.doneMale !== undefined ? d.doneMale : Boolean(d.done);
    const isFemaleDone = d.doneFemale !== undefined ? d.doneFemale : Boolean(d.done);
    if (isMaleDone) doneSlots++;
    if (isFemaleDone) doneSlots++;
  });
  const pct = totalSlots > 0 ? Math.round((doneSlots / totalSlots) * 100) : 0;
  document.getElementById('docs-progress-text').textContent = `${doneSlots} dari ${totalSlots} ceklis selesai (Laki-laki & Perempuan)`;
  document.getElementById('docs-progress-pct').textContent = `${pct}%`;
  document.getElementById('docs-progress-bar').style.width = `${pct}%`;

  const groups = {};
  docs.forEach(d => { (groups[d.stage] = groups[d.stage] || []).push(d); });
  container.innerHTML = Object.keys(groups).sort().map(stage => {
    const items = groups[stage];
    const stageDone = items.filter(i => {
      const m = i.doneMale !== undefined ? i.doneMale : Boolean(i.done);
      const f = i.doneFemale !== undefined ? i.doneFemale : Boolean(i.done);
      return m && f;
    }).length;
    return `
      <div class="glass-card rounded-3xl p-4 shadow-card space-y-2.5">
        <div class="flex items-center justify-between pb-2 border-b border-stone-100">
          <h3 class="text-xs font-bold text-charcoal">${stage}</h3>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cream-dark text-stone-500">${stageDone}/${items.length} lengkap</span>
        </div>
        <div class="space-y-2">
          ${items.map(item => {
            const isMaleDone = item.doneMale !== undefined ? item.doneMale : Boolean(item.done);
            const isFemaleDone = item.doneFemale !== undefined ? item.doneFemale : Boolean(item.done);
            const allDone = isMaleDone && isFemaleDone;

            const maleCircleClass = isMaleDone
              ? 'bg-sage text-white border border-sage shadow-sm'
              : 'bg-[#FDEBED] text-[#D1495B] border border-[#D1495B]/45';
            const femaleCircleClass = isFemaleDone
              ? 'bg-sage text-white border border-sage shadow-sm'
              : 'bg-[#FDEBED] text-[#D1495B] border border-[#D1495B]/45';

            return `
            <div class="flex items-center gap-3 p-2.5 rounded-2xl transition ${allDone ? 'bg-sage-light/40 border border-sage/25' : 'bg-cream/60 border border-stone-200/70'}">
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" onclick="toggleDocGender('${item.id}', 'male')" title="Status Laki-laki (Dimas): ${isMaleDone ? 'Sudah' : 'Belum'}" class="w-9 h-9 rounded-full flex items-center justify-center transition active:scale-90 ${maleCircleClass}">
                  <i class="fa-solid fa-mars text-sm"></i>
                </button>
                <button type="button" onclick="toggleDocGender('${item.id}', 'female')" title="Status Perempuan (Laily): ${isFemaleDone ? 'Sudah' : 'Belum'}" class="w-9 h-9 rounded-full flex items-center justify-center transition active:scale-90 ${femaleCircleClass}">
                  <i class="fa-solid fa-venus text-sm"></i>
                </button>
              </div>
              <div class="flex-1 min-w-0">
                <p class="text-xs font-semibold ${allDone ? 'text-sage line-through' : 'text-charcoal'}">${item.title}</p>
                ${item.note ? `<p class="text-[11px] text-stone-500 mt-0.5">${item.note}</p>` : ''}
                <div class="flex items-center gap-2 mt-1 text-[10px] font-semibold">
                  <span class="${isMaleDone ? 'text-sage' : 'text-[#D1495B]'}"><i class="fa-solid fa-mars mr-0.5"></i>${isMaleDone ? 'Sudah' : 'Belum'}</span>
                  <span class="text-stone-300">•</span>
                  <span class="${isFemaleDone ? 'text-sage' : 'text-[#D1495B]'}"><i class="fa-solid fa-venus mr-0.5"></i>${isFemaleDone ? 'Sudah' : 'Belum'}</span>
                </div>
              </div>
              ${item.id.startsWith('d-custom-') ? `<button onclick="deleteDocItem('${item.id}')" class="w-7 h-7 text-stone-400 hover:text-red-500 shrink-0"><i class="fa-solid fa-trash text-[11px]"></i></button>` : ''}
            </div>`;
          }).join('')}
        </div>
      </div>`;
  }).join('');
}

window.toggleDocGender = (id, gender) => {
  const item = (appState.docs || []).find(d => d.id === id);
  if (!item) return;

  // Pastikan field lama 'done' dimigrasi dengan rapi jika belum ada doneMale/doneFemale
  if (item.doneMale === undefined) item.doneMale = Boolean(item.done);
  if (item.doneFemale === undefined) item.doneFemale = Boolean(item.done);

  if (gender === 'male') {
    item.doneMale = !item.doneMale;
  } else {
    item.doneFemale = !item.doneFemale;
  }
  item.done = Boolean(item.doneMale && item.doneFemale);
  item.by = currentUser || 'Pasangan';

  const labelGender = gender === 'male' ? 'Laki-laki (Dimas)' : 'Perempuan (Laily)';
  const isNowDone = gender === 'male' ? item.doneMale : item.doneFemale;
  pushNotification(`${isNowDone ? 'menyelesaikan' : 'membatalkan ceklis'} berkas "${item.title}" untuk ${labelGender}`, false);
  persistState();
  renderAll();
};

window.deleteDocItem = (id) => {
  appState.docs = (appState.docs || []).filter(d => d.id !== id);
  persistState(); renderAll(); showToast('Berkas tambahan dihapus.');
};

function renderAll() {
  document.getElementById('header-user-name').textContent = currentUser || 'Pasangan';
  checkDueBillsAndNotify();
  renderDashboard();
  renderVendors();
  renderDocs();
  renderNotifications();
}

function enterApp(userName) {
  currentUser = userName;
  localStorage.setItem('wp_current_user', currentUser);
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('main-app').classList.remove('hidden');
  document.getElementById('main-app').classList.add('flex');
  updateOnlineStatus();
  startCountdown();
  renderAll();

  connectFirebase({
    onStatusChange: (pillText, descText, status) => {
      const pill = document.getElementById('sync-mode-pill');
      pill.textContent = pillText;
      pill.className = status === 'online' ? 'px-3 py-1 rounded-full bg-sage-light text-sage text-[11px] font-semibold shrink-0' : status === 'warning' ? 'px-3 py-1 rounded-full bg-amber-100 text-amber-700 text-[11px] font-semibold shrink-0' : 'px-3 py-1 rounded-full bg-cream-dark text-stone-600 text-[11px] font-semibold shrink-0';
      document.getElementById('sync-status-desc').textContent = descText;
    },
    onRemoteUpdate: (remote) => {
      appState = {
        ...appState,
        weddingDate: remote.weddingDate || appState.weddingDate,
        balance: typeof remote.balance === 'number' ? remote.balance : appState.balance,
        vendors: Array.isArray(remote.vendors) ? remote.vendors : appState.vendors,
        docs: Array.isArray(remote.docs) ? remote.docs : appState.docs,
        notifications: Array.isArray(remote.notifications) ? remote.notifications : appState.notifications,
      };
      saveLocalState();
      startCountdown();
      renderAll();
    },
    onInitialEmpty: () => saveToCloud(appState)
  });

  showToast(`Selamat datang, ${currentUser}!`);
}

// Event Listeners
document.getElementById('quick-dimas-btn').addEventListener('click', () => enterApp('Dimas'));
document.getElementById('quick-laily-btn').addEventListener('click', () => enterApp('Laily'));
document.getElementById('logout-btn').addEventListener('click', () => {
  localStorage.removeItem('wp_current_user'); currentUser = null;
  document.getElementById('main-app').classList.add('hidden');
  document.getElementById('auth-screen').classList.remove('hidden');
});

document.querySelectorAll('.nav-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    ['dashboard', 'vendors', 'docs', 'settings'].forEach(t => document.getElementById(`view-${t}`).classList.toggle('hidden', t !== target));
    document.querySelectorAll('.nav-tab').forEach(b => {
      const isActive = b.dataset.tab === target;
      b.classList.toggle('text-rosegold', isActive); b.classList.toggle('font-bold', isActive);
      b.classList.toggle('text-stone-400', !isActive); b.classList.toggle('font-medium', !isActive);
    });
  });
});

// Modals & Forms
const docModal = document.getElementById('doc-modal');
document.getElementById('open-add-doc-btn').addEventListener('click', () => { document.getElementById('doc-form').reset(); docModal.classList.remove('hidden'); });
document.getElementById('close-doc-modal').addEventListener('click', () => docModal.classList.add('hidden'));
document.getElementById('doc-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = document.getElementById('doc-title-input').value.trim();
  if (!title) return;
  appState.docs.push({ id: 'd-custom-' + Date.now(), stage: document.getElementById('doc-stage-input').value, title, note: document.getElementById('doc-note-input').value.trim(), doneMale: false, doneFemale: false, done: false, by: null });
  pushNotification(`menambahkan syarat berkas "${title}"`, false);
  persistState(); renderAll(); docModal.classList.add('hidden'); showToast('Berkas baru ditambahkan!');
});

const vendorModal = document.getElementById('vendor-modal');
document.getElementById('open-add-vendor-btn').addEventListener('click', () => { document.getElementById('vendor-modal-title').textContent = 'Tambah Vendor Baru'; document.getElementById('vendor-form').reset(); document.getElementById('vendor-id').value = ''; vendorModal.classList.remove('hidden'); });
['close-vendor-modal', 'cancel-vendor-btn'].forEach(id => document.getElementById(id).addEventListener('click', () => vendorModal.classList.add('hidden')));

window.editVendor = (id) => {
  const v = appState.vendors.find(x => x.id === id); if (!v) return;
  document.getElementById('vendor-modal-title').textContent = 'Edit Vendor';
  document.getElementById('vendor-id').value = v.id;
  document.getElementById('vendor-category').value = v.category;
  document.getElementById('vendor-name').value = v.name;
  document.getElementById('vendor-price').value = v.price;
  document.getElementById('vendor-dp').value = v.dp;
  document.getElementById('vendor-payment-status').value = v.paymentStatus;
  document.getElementById('vendor-process-status').value = v.processStatus;
  document.getElementById('vendor-due-date').value = v.dueDate || '';
  document.getElementById('vendor-notes').value = v.notes || '';
  vendorModal.classList.remove('hidden');
};

window.deleteVendor = (id) => {
  const v = appState.vendors.find(x => x.id === id); if (!v) return;
  appState.vendors = appState.vendors.filter(x => x.id !== id);
  pushNotification(`menghapus vendor "${v.name}"`); persistState(); renderAll(); showToast(`Vendor "${v.name}" dihapus.`);
};

document.getElementById('vendor-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const id = document.getElementById('vendor-id').value;
  const data = {
    category: document.getElementById('vendor-category').value,
    name: document.getElementById('vendor-name').value.trim(),
    price: Number(document.getElementById('vendor-price').value) || 0,
    paymentStatus: document.getElementById('vendor-payment-status').value,
    processStatus: document.getElementById('vendor-process-status').value,
    dueDate: document.getElementById('vendor-due-date').value || '',
    notes: document.getElementById('vendor-notes').value.trim(),
    updatedBy: currentUser, updatedAt: new Date().toISOString()
  };
  data.dp = data.paymentStatus === 'Lunas' ? data.price : (Number(document.getElementById('vendor-dp').value) || 0);
  if (id) {
    const idx = appState.vendors.findIndex(x => x.id === id);
    if (idx !== -1) appState.vendors[idx] = { ...appState.vendors[idx], ...data };
    pushNotification(`memperbarui vendor "${data.name}"`);
  } else {
    appState.vendors.unshift({ id: 'v-' + Date.now(), ...data });
    pushNotification(`menambahkan vendor baru "${data.name}"`);
  }
  persistState(); renderAll(); vendorModal.classList.add('hidden'); showToast('Vendor berhasil disimpan!');
});

['search-vendor-input', 'filter-category', 'filter-process', 'filter-payment'].forEach(id => {
  document.getElementById(id).addEventListener('input', renderVendors);
  document.getElementById(id).addEventListener('change', renderVendors);
});

const balanceModal = document.getElementById('balance-modal');
document.getElementById('add-balance-btn').addEventListener('click', () => { document.getElementById('balance-mode').value = 'add'; document.getElementById('balance-modal-title').textContent = 'Tambah Saldo'; document.getElementById('balance-amount-input').value = ''; balanceModal.classList.remove('hidden'); });
document.getElementById('edit-balance-btn').addEventListener('click', () => { document.getElementById('balance-mode').value = 'set'; document.getElementById('balance-modal-title').textContent = 'Edit Saldo'; document.getElementById('balance-amount-input').value = appState.balance; balanceModal.classList.remove('hidden'); });
document.getElementById('close-balance-modal').addEventListener('click', () => balanceModal.classList.add('hidden'));
document.getElementById('balance-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const amt = Number(document.getElementById('balance-amount-input').value) || 0;
  if (document.getElementById('balance-mode').value === 'add') appState.balance += amt;
  else appState.balance = amt;
  persistState(); renderAll(); balanceModal.classList.add('hidden'); showToast('Saldo diperbarui!');
});

const dateModal = document.getElementById('date-modal');
document.getElementById('edit-date-btn').addEventListener('click', () => { document.getElementById('wedding-date-input').value = appState.weddingDate; dateModal.classList.remove('hidden'); });
document.getElementById('close-date-modal').addEventListener('click', () => dateModal.classList.add('hidden'));
document.getElementById('date-form').addEventListener('submit', (e) => {
  e.preventDefault();
  appState.weddingDate = document.getElementById('wedding-date-input').value;
  persistState(); startCountdown(); renderAll(); dateModal.classList.add('hidden'); showToast('Tanggal diperbarui!');
});

const notifModal = document.getElementById('notif-modal');
document.getElementById('open-notif-btn').addEventListener('click', () => { appState.unreadNotif = 0; saveLocalState(); renderDashboard(); renderNotifications(); notifModal.classList.remove('hidden'); });
document.getElementById('see-all-notif-btn').addEventListener('click', () => { appState.unreadNotif = 0; saveLocalState(); renderDashboard(); renderNotifications(); notifModal.classList.remove('hidden'); });
document.getElementById('close-notif-modal').addEventListener('click', () => notifModal.classList.add('hidden'));

document.getElementById('enable-web-notif-btn').addEventListener('click', async () => {
  if (!('Notification' in window)) return showToast('Browser tidak mendukung notifikasi.', 'error');
  const perm = await Notification.requestPermission();
  showToast(perm === 'granted' ? 'Notifikasi diaktifkan!' : 'Izin notifikasi ditolak.', perm === 'granted' ? 'success' : 'info');
});

function downloadFile(filename, content, mime) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: mime }));
  a.download = filename; a.click();
}
document.getElementById('export-json-btn').addEventListener('click', () => downloadFile('weddingplan-backup.json', JSON.stringify(appState, null, 2), 'application/json'));
document.getElementById('export-csv-btn').addEventListener('click', () => {
  const rows = (appState.vendors || []).map(v => `"${v.category}","${v.name}",${v.price},${v.dp},"${v.paymentStatus}","${v.processStatus}"`);
  downloadFile('weddingplan-vendor.csv', ['Kategori,Nama,Harga,DP,Pembayaran,Proses', ...rows].join('\n'), 'text/csv;charset=utf-8;');
});

if (currentUser) enterApp(currentUser);