const API = {
  order: 'http://localhost:3001',
  payment: 'http://localhost:3002',
  inventory: 'http://localhost:3003',
  saga: 'http://localhost:3004',
};

// Tab navigation
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    loadTabData(btn.dataset.tab);
  });
});

function loadTabData(tab) {
  switch (tab) {
    case 'orders': loadOrders(); break;
    case 'payments': loadPayments(); break;
    case 'inventory': loadStock(); loadReservations(); break;
    case 'sagas': loadSagas(); loadProcessedEvents(); break;
    case 'outbox': loadOutbox('order'); loadOutbox('payment'); loadOutbox('inventory'); break;
  }
}

// Service health check
async function checkServices() {
  const container = document.getElementById('service-status');
  const services = [
    { name: 'Order', url: API.order, key: 'order' },
    { name: 'Payment', url: API.payment, key: 'payment' },
    { name: 'Inventory', url: API.inventory, key: 'inventory' },
    { name: 'Saga', url: API.saga, key: 'saga' },
  ];

  container.innerHTML = '';
  for (const svc of services) {
    const dot = document.createElement('div');
    dot.className = 'status-dot';
    try {
      const res = await fetch(svc.url + '/health', { signal: AbortSignal.timeout(3000) });
      if (res.ok) dot.classList.add('up');
    } catch {}
    dot.innerHTML = `<span class="dot"></span>${svc.name}`;
    container.appendChild(dot);
  }
}

// Helpers
function formatDate(d) {
  if (!d) return '-';
  const dt = new Date(d);
  return dt.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });
}

function badge(status) {
  if (!status) return '';
  const s = status.toLowerCase();
  let cls = 'badge-pending';
  if (['completed', 'approved', 'published', 'reserved', 'confirmed'].includes(s)) cls = 'badge-completed';
  else if (['failed', 'rejected', 'cancelled', 'reservation_failed'].includes(s)) cls = 'badge-failed';
  else if (['processing', 'requested'].includes(s)) cls = 'badge-processing';
  else if (['compensating'].includes(s)) cls = 'badge-compensating';
  return `<span class="badge ${cls}">${status}</span>`;
}

async function fetchJson(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(res.statusText);
    return await res.json();
  } catch (err) {
    console.warn('Fetch failed:', url, err.message);
    return null;
  }
}

function fillTable(tableId, emptyId, rows, renderRow) {
  const tbody = document.querySelector('#' + tableId + ' tbody');
  const empty = document.getElementById(emptyId);
  if (!rows || rows.length === 0) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  tbody.innerHTML = rows.map(renderRow).join('');
}

// Orders
document.getElementById('create-order-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const result = document.getElementById('order-result');
  const body = {
    customerId: document.getElementById('order-customer').value,
    items: [{
      productId: document.getElementById('order-product').value,
      quantity: parseInt(document.getElementById('order-qty').value),
      unitPrice: parseFloat(document.getElementById('order-price').value),
    }],
  };
  try {
    const res = await fetch(API.order + '/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (res.ok) {
      result.className = 'result-msg success';
      result.textContent = 'Order created: ' + (data.id || data.orderId || JSON.stringify(data));
      e.target.reset();
      loadOrders();
    } else {
      result.className = 'result-msg error';
      result.textContent = 'Error: ' + (data.message || res.statusText);
    }
  } catch (err) {
    result.className = 'result-msg error';
    result.textContent = 'Connection error: ' + err.message;
  }
});

async function loadOrders() {
  const data = await fetchJson(API.order + '/orders/all');
  fillTable('orders-table', 'orders-empty', data, row => `
    <tr>
      <td title="${row.id}">${(row.id || '').substring(0, 8)}...</td>
      <td>${row.customer_id || row.customerId || '-'}</td>
      <td>${badge(row.status)}</td>
      <td>${row.total_amount != null ? parseFloat(row.total_amount).toFixed(2) : '-'}</td>
      <td>${formatDate(row.created_at || row.createdAt)}</td>
    </tr>
  `);
}

// Payments
async function loadPayments() {
  const data = await fetchJson(API.payment + '/payments');
  fillTable('payments-table', 'payments-empty', data, row => `
    <tr>
      <td title="${row.id}">${(row.id || '').substring(0, 8)}...</td>
      <td title="${row.order_id}">${(row.order_id || row.orderId || '').substring(0, 8)}...</td>
      <td>${row.amount != null ? parseFloat(row.amount).toFixed(2) : '-'}</td>
      <td>${badge(row.status)}</td>
      <td>${row.transaction_id || row.transactionId || '-'}</td>
      <td>${formatDate(row.created_at || row.createdAt)}</td>
    </tr>
  `);
}

// Inventory
async function loadStock() {
  const data = await fetchJson(API.inventory + '/stock');
  fillTable('stock-table', 'stock-empty', data, row => `
    <tr>
      <td>${row.product_id || row.productId}</td>
      <td>${row.available_quantity ?? row.availableQuantity ?? '-'}</td>
      <td>${row.reserved_quantity ?? row.reservedQuantity ?? 0}</td>
      <td>${formatDate(row.updated_at || row.updatedAt)}</td>
    </tr>
  `);
}

async function loadReservations() {
  const data = await fetchJson(API.inventory + '/reservations');
  fillTable('reservations-table', 'reservations-empty', data, row => `
    <tr>
      <td title="${row.id}">${(row.id || '').substring(0, 8)}...</td>
      <td title="${row.order_id}">${(row.order_id || row.orderId || '').substring(0, 8)}...</td>
      <td>${row.product_id || row.productId}</td>
      <td>${row.quantity}</td>
      <td>${badge(row.status)}</td>
      <td>${formatDate(row.created_at || row.createdAt)}</td>
    </tr>
  `);
}

// Sagas
async function loadSagas() {
  const data = await fetchJson(API.saga + '/sagas');
  const container = document.getElementById('sagas-list');
  const empty = document.getElementById('sagas-empty');

  if (!data || data.length === 0) {
    container.innerHTML = '';
    empty.style.display = 'block';
    return;
  }

  empty.style.display = 'none';
  const stepNames = ['RESERVE_STOCK', 'PROCESS_PAYMENT', 'CONFIRM_ORDER'];

  container.innerHTML = data.map(saga => {
    const currentStep = saga.current_step ?? saga.currentStep ?? 0;
    const status = saga.status || 'PENDING';
    const isFailed = status === 'FAILED' || status === 'COMPENSATING';
    const isCompleted = status === 'COMPLETED';

    const pills = stepNames.map((name, i) => {
      let cls = 'pending';
      if (isCompleted || i < currentStep) cls = 'done';
      else if (i === currentStep && !isFailed) cls = 'active';
      else if (i === currentStep && isFailed) cls = 'failed';
      return `<span class="saga-step-pill ${cls}">${name}</span>`;
    }).join('<span class="saga-step-arrow">&rarr;</span>');

    return `
      <div class="saga-card">
        <div class="saga-card-header">
          <h3>Saga <small>${(saga.id || '').substring(0, 8)}...</small></h3>
          ${badge(status)}
        </div>
        <div style="font-size:0.8rem; color:var(--text-dim); margin-bottom:0.5rem;">
          Order: ${(saga.order_id || saga.orderId || '').substring(0, 8)}... |
          Created: ${formatDate(saga.created_at || saga.createdAt)} |
          Updated: ${formatDate(saga.updated_at || saga.updatedAt)}
        </div>
        <div class="saga-steps-row">${pills}</div>
      </div>
    `;
  }).join('');
}

async function loadProcessedEvents() {
  const data = await fetchJson(API.saga + '/events');
  fillTable('events-table', 'events-empty', data, row => `
    <tr>
      <td title="${row.event_id}">${(row.event_id || row.eventId || '').substring(0, 12)}...</td>
      <td>${row.event_type || row.eventType || '-'}</td>
      <td>${formatDate(row.processed_at || row.processedAt)}</td>
      <td>${row.result || '-'}</td>
    </tr>
  `);
}

// Outbox
async function loadOutbox(service) {
  let url;
  switch (service) {
    case 'order': url = API.order + '/orders/outbox'; break;
    case 'payment': url = API.payment + '/outbox'; break;
    case 'inventory': url = API.inventory + '/outbox'; break;
  }
  const data = await fetchJson(url);
  fillTable('outbox-' + service + '-table', 'outbox-' + service + '-empty', data, row => `
    <tr>
      <td title="${row.id}">${(row.id || '').substring(0, 8)}...</td>
      <td>${row.event_type || row.eventType || '-'}</td>
      <td>${badge(row.status)}</td>
      <td>${formatDate(row.created_at || row.createdAt)}</td>
    </tr>
  `);
}

// Initial load
checkServices();
loadOrders();
setInterval(checkServices, 15000);
