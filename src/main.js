import { watchAuthState, logout } from './services/auth.js';
import {
  subscribeToRestaurant,
  ensureRestaurantDoc
} from './services/restaurant.js';
import {
  subscribeToOrders,
  updateOrderStatus,
  cancelOrder,
  nextStatus,
  countValidOrders,
  ordersByHostel,
  recordManualAdjustment,
  subscribeToAdjustments,
  HOSTELS
} from './services/orders.js';

// ---------- Auth guard ----------
let currentUser = null;
let unsubRestaurant = null;
let unsubOrders = null;
let unsubAdjustments = null;

watchAuthState((user) => {
  if (!user) {
    // Not authenticated — redirect to login.
    window.location.replace('/restaurant-login.html');
    return;
  }
  currentUser = user;
  document.getElementById('staffEmail').textContent = user.email || '';
  boot();
});

document.getElementById('signOutBtn').addEventListener('click', async () => {
  await logout();
  window.location.replace('/restaurant-login.html');
});

// ---------- State ----------
let restaurant = null;
let orders = [];
let adjustments = [];
let restaurantLoaded = false;
let ordersLoaded = false;

function showToast(message, type = '') {
  const toastEl = document.getElementById('toast');
  toastEl.textContent = message;
  toastEl.className = `toast show ${type}`;
  setTimeout(() => (toastEl.className = 'toast'), 3200);
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}

function formatTime(ts) {
  if (!ts?.toDate) return '—';
  return ts.toDate().toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

async function boot() {
  try {
    await ensureRestaurantDoc();
  } catch (err) {
    console.error('ensureRestaurantDoc failed:', err);
  }

  unsubRestaurant = subscribeToRestaurant(
    (data) => { restaurant = data; restaurantLoaded = true; renderAll(); },
    () => showToast("We couldn't load restaurant settings.", 'error')
  );

  unsubOrders = subscribeToOrders(
    (data) => { orders = data; ordersLoaded = true; renderAll(); },
    () => showToast("We couldn't load orders. Please try again.", 'error')
  );

  unsubAdjustments = subscribeToAdjustments(
    (data) => { adjustments = data; renderAdjustmentLog(); },
    () => {}
  );
}

// ---------- Render: KPIs + progress ----------
function renderKpisAndProgress() {
  const kpiSection = document.getElementById('kpiSection');
  const progressSection = document.getElementById('progressSection');

  if (!restaurantLoaded || !ordersLoaded) {
    kpiSection.innerHTML = `<div class="skeleton" style="height:90px;"></div>`;
    progressSection.innerHTML = `<div class="skeleton" style="height:180px;margin-top:20px;"></div>`;
    return;
  }

  const target = restaurant?.targetOrders || 10;
  const count = countValidOrders(orders);
  const remaining = Math.max(target - count, 0);
  const unlocked = count >= target;
  const pct = Math.min((count / target) * 100, 100);

  kpiSection.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Total Orders</div>
        <div class="kpi-value">${count}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Target</div>
        <div class="kpi-value">${target}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Remaining</div>
        <div class="kpi-value">${remaining}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Delivery Status</div>
        <div class="kpi-value ${unlocked ? 'status-unlocked' : 'status-collecting'}">
          ${unlocked ? 'FREE DELIVERY UNLOCKED' : 'Collecting Orders'}
        </div>
      </div>
    </div>
  `;

  let msg;
  if (unlocked) msg = '🎉 FREE DELIVERY UNLOCKED — Udupi Kitchen has reached the target!';
  else if (remaining === 1) msg = '🔥 ONE MORE ORDER!';
  else msg = `${remaining} more order${remaining === 1 ? '' : 's'} until FREE DELIVERY`;

  progressSection.innerHTML = `
    <div class="progress-card ${unlocked ? 'unlocked' : ''}">
      <div class="progress-eyebrow">IIITM Gwalior</div>
      <div class="progress-title">${restaurant?.name || 'Udupi Kitchen'} Group Order</div>
      <div class="progress-count">${count} <small>/ ${target}</small></div>
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
      <div class="progress-msg">${msg}</div>
    </div>
  `;

  document.getElementById('actualOrdersLabel').textContent = `${count} / ${target}`;
}

// ---------- Render: orders table ----------
function renderOrdersTable() {
  const wrap = document.getElementById('ordersTableWrap');

  if (!ordersLoaded) {
    wrap.innerHTML = `<div class="skeleton" style="height:200px;"></div>`;
    return;
  }

  if (orders.length === 0) {
    wrap.innerHTML = `
      <div class="state-block">
        <h3>No orders yet</h3>
        <p>Orders will appear here as soon as students join the group order.</p>
      </div>`;
    return;
  }

  const rows = orders.map((o) => {
    const next = nextStatus(o.status);
    const canCancel = o.status !== 'Delivered' && o.status !== 'Cancelled';
    return `
      <tr>
        <td>${escapeHtml(o.studentName)}</td>
        <td>${escapeHtml(o.hostel)}</td>
        <td>${escapeHtml(o.roomNumber)}</td>
        <td class="order-detail-cell">${escapeHtml(o.orderDetails)}</td>
        <td>${escapeHtml(o.phone)}</td>
        <td>${formatTime(o.createdAt)}</td>
        <td><span class="status-pill status-${o.status}">${o.status}</span></td>
        <td>
          <div class="row-actions">
            ${next ? `<button class="btn btn-primary btn-sm" data-action="advance" data-id="${o.id}" data-next="${next}">${next}</button>` : ''}
            ${canCancel ? `<button class="btn btn-danger btn-sm" data-action="cancel" data-id="${o.id}">Cancel</button>` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join('');

  wrap.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Student</th><th>Hostel</th><th>Room</th><th>Order</th>
            <th>Phone</th><th>Time</th><th>Status</th><th>Actions</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;

  wrap.querySelectorAll('[data-action="advance"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        await updateOrderStatus(btn.dataset.id, btn.dataset.next);
      } catch (err) {
        console.error('updateOrderStatus failed:', err);
        showToast("Couldn't update order status.", 'error');
      } finally {
        btn.disabled = false;
      }
    });
  });

  wrap.querySelectorAll('[data-action="cancel"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Cancel this order?')) return;
      btn.disabled = true;
      try {
        await cancelOrder(btn.dataset.id);
      } catch (err) {
        console.error('cancelOrder failed:', err);
        showToast("Couldn't cancel order.", 'error');
      } finally {
        btn.disabled = false;
      }
    });
  });
}

// ---------- Render: hostel breakdown ----------
function renderHostels() {
  const counts = ordersByHostel(orders);
  const total = Math.max(1, Object.values(counts).reduce((a, b) => a + b, 0));
  const max = Math.max(1, ...Object.values(counts));
  document.getElementById('hostelList').innerHTML = HOSTELS.map((h) => `
    <div class="hostel-row">
      <div class="hostel-name">${h}</div>
      <div class="hostel-bar-track"><div class="hostel-bar-fill" style="width:${(counts[h] / max) * 100}%"></div></div>
      <div class="hostel-count">${counts[h]} (${Math.round((counts[h] / total) * 100)}%)</div>
    </div>
  `).join('');
}

// ---------- Render: adjustment log ----------
function renderAdjustmentLog() {
  const el = document.getElementById('adjustmentLog');
  if (adjustments.length === 0) {
    el.innerHTML = `<div class="adj-log-item">No manual adjustments logged.</div>`;
    return;
  }
  el.innerHTML = adjustments.slice(0, 10).map((a) => `
    <div class="adj-log-item">
      <b>${a.delta > 0 ? '+' : ''}${a.delta}</b> — ${escapeHtml(a.reason)}
      <div style="opacity:0.7;">${escapeHtml(a.staffEmail || '')} · ${formatTime(a.createdAt)}</div>
    </div>
  `).join('');
}

function renderAll() {
  renderKpisAndProgress();
  renderOrdersTable();
  renderHostels();
}

// ---------- Manual adjustment modal ----------
const adjOverlay = document.getElementById('adjOverlay');
const adjForm = document.getElementById('adjForm');

document.getElementById('openAdjustmentBtn').addEventListener('click', () => {
  adjForm.reset();
  document.getElementById('f-reason').classList.remove('invalid');
  adjOverlay.classList.add('open');
});
document.getElementById('closeAdjModal').addEventListener('click', () => adjOverlay.classList.remove('open'));
adjOverlay.addEventListener('click', (e) => { if (e.target === adjOverlay) adjOverlay.classList.remove('open'); });

adjForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const reason = adjForm.reason.value.trim();
  const reasonField = document.getElementById('f-reason');
  if (!reason) {
    reasonField.classList.add('invalid');
    return;
  }
  reasonField.classList.remove('invalid');

  try {
    await recordManualAdjustment({
      delta: Number(adjForm.delta.value),
      reason,
      staffEmail: currentUser?.email || 'unknown'
    });
    adjOverlay.classList.remove('open');
    showToast('Adjustment logged.', 'success');
  } catch (err) {
    console.error('recordManualAdjustment failed:', err);
    showToast("Couldn't save adjustment.", 'error');
  }
});
