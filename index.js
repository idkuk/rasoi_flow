const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'rasoiflow.json');

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function defaultData() {
  return { kitchens: {}, activeKitchenId: null };
}

function loadData() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify(defaultData(), null, 2));
      return defaultData();
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaultData();
    if (!parsed.kitchens) parsed.kitchens = {};
    if (!parsed.activeKitchenId) parsed.activeKitchenId = null;
    return parsed;
  } catch (e) {
    console.error('Failed to load data, resetting:', e.message);
    const fresh = defaultData();
    try { fs.writeFileSync(DATA_FILE, JSON.stringify(fresh, null, 2)); } catch (_) {}
    return fresh;
  }
}

function saveData(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error('Failed to save data:', e.message);
  }
}

function uid(prefix) {
  return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function sampleKitchen() {
  const kid = uid('k');
  return {
    id: kid,
    name: 'Maa\u2019s Tiffin Kitchen',
    createdAt: Date.now(),
    dishes: [
      {
        id: uid('d'),
        name: 'Paneer Tiffin',
        ingredients: [
          { name: 'Paneer', qty: 150, unit: 'g' },
          { name: 'Roti', qty: 3, unit: 'pcs' },
          { name: 'Dal', qty: 100, unit: 'g' }
        ]
      },
      {
        id: uid('d'),
        name: 'Dal Khichdi',
        ingredients: [
          { name: 'Rice', qty: 100, unit: 'g' },
          { name: 'Moong Dal', qty: 50, unit: 'g' },
          { name: 'Ghee', qty: 10, unit: 'g' }
        ]
      },
      {
        id: uid('d'),
        name: 'Paneer Roll',
        ingredients: [
          { name: 'Paneer', qty: 80, unit: 'g' },
          { name: 'Roti', qty: 1, unit: 'pcs' },
          { name: 'Onion', qty: 30, unit: 'g' }
        ]
      }
    ],
    orders: []
  };
}

// ---- Routes ----

app.get('/api/state', (req, res) => {
  res.json(loadData());
});

app.post('/api/kitchens', (req, res) => {
  const data = loadData();
  const name = (req.body && req.body.name ? String(req.body.name).trim() : '') || 'New Cloud Kitchen';
  const kid = uid('k');
  const kitchen = { id: kid, name, createdAt: Date.now(), dishes: [], orders: [] };
  data.kitchens[kid] = kitchen;
  if (!data.activeKitchenId) data.activeKitchenId = kid;
  saveData(data);
  res.json(kitchen);
});

app.post('/api/kitchens/sample', (req, res) => {
  const data = loadData();
  const kitchen = sampleKitchen();
  data.kitchens[kitchen.id] = kitchen;
  data.activeKitchenId = kitchen.id;
  saveData(data);
  res.json(kitchen);
});

app.post('/api/kitchens/:id/activate', (req, res) => {
  const data = loadData();
  if (!data.kitchens[req.params.id]) return res.status(404).json({ error: 'Kitchen not found' });
  data.activeKitchenId = req.params.id;
  saveData(data);
  res.json({ ok: true });
});

app.delete('/api/kitchens/:id', (req, res) => {
  const data = loadData();
  delete data.kitchens[req.params.id];
  if (data.activeKitchenId === req.params.id) {
    data.activeKitchenId = Object.keys(data.kitchens)[0] || null;
  }
  saveData(data);
  res.json({ ok: true });
});

app.put('/api/kitchens/:id', (req, res) => {
  const data = loadData();
  const k = data.kitchens[req.params.id];
  if (!k) return res.status(404).json({ error: 'Kitchen not found' });
  if (req.body && req.body.name) k.name = String(req.body.name).trim() || k.name;
  saveData(data);
  res.json(k);
});

// Dishes
app.post('/api/kitchens/:id/dishes', (req, res) => {
  const data = loadData();
  const k = data.kitchens[req.params.id];
  if (!k) return res.status(404).json({ error: 'Kitchen not found' });
  const name = (req.body && req.body.name ? String(req.body.name).trim() : '') || 'Untitled Dish';
  const ingredients = Array.isArray(req.body && req.body.ingredients) ? req.body.ingredients : [];
  const dish = { id: uid('d'), name, ingredients: ingredients.map(i => ({
    name: String(i.name || '').trim(),
    qty: Number(i.qty) || 0,
    unit: String(i.unit || 'g').trim()
  })).filter(i => i.name) };
  k.dishes.push(dish);
  saveData(data);
  res.json(dish);
});

app.put('/api/kitchens/:id/dishes/:dishId', (req, res) => {
  const data = loadData();
  const k = data.kitchens[req.params.id];
  if (!k) return res.status(404).json({ error: 'Kitchen not found' });
  const dish = k.dishes.find(d => d.id === req.params.dishId);
  if (!dish) return res.status(404).json({ error: 'Dish not found' });
  if (req.body && req.body.name) dish.name = String(req.body.name).trim();
  if (req.body && Array.isArray(req.body.ingredients)) {
    dish.ingredients = req.body.ingredients.map(i => ({
      name: String(i.name || '').trim(),
      qty: Number(i.qty) || 0,
      unit: String(i.unit || 'g').trim()
    })).filter(i => i.name);
  }
  saveData(data);
  res.json(dish);
});

app.delete('/api/kitchens/:id/dishes/:dishId', (req, res) => {
  const data = loadData();
  const k = data.kitchens[req.params.id];
  if (!k) return res.status(404).json({ error: 'Kitchen not found' });
  k.dishes = k.dishes.filter(d => d.id !== req.params.dishId);
  saveData(data);
  res.json({ ok: true });
});

// Orders
app.post('/api/kitchens/:id/orders', (req, res) => {
  const data = loadData();
  const k = data.kitchens[req.params.id];
  if (!k) return res.status(404).json({ error: 'Kitchen not found' });
  const body = req.body || {};
  const items = Array.isArray(body.items) ? body.items : [];
  const order = {
    id: uid('o'),
    customerName: String(body.customerName || '').trim(),
    source: String(body.source || 'Phone').trim(),
    note: String(body.note || '').trim(),
    address: String(body.address || '').trim(),
    time: String(body.time || '').trim(),
    paymentStatus: String(body.paymentStatus || 'Pending').trim(),
    items: items.map(it => ({
      dishId: String(it.dishId || ''),
      dishName: String(it.dishName || '').trim(),
      qty: Number(it.qty) || 1
    })),
    status: String(body.status || 'new').trim(),
    createdAt: Date.now()
  };
  k.orders.unshift(order);
  saveData(data);
  res.json(order);
});

app.put('/api/kitchens/:id/orders/:orderId', (req, res) => {
  const data = loadData();
  const k = data.kitchens[req.params.id];
  if (!k) return res.status(404).json({ error: 'Kitchen not found' });
  const order = k.orders.find(o => o.id === req.params.orderId);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  const b = req.body || {};
  if (b.status) order.status = String(b.status);
  if (b.paymentStatus) order.paymentStatus = String(b.paymentStatus);
  if (typeof b.note === 'string') order.note = b.note;
  if (typeof b.customerName === 'string') order.customerName = b.customerName;
  if (typeof b.address === 'string') order.address = b.address;
  if (typeof b.time === 'string') order.time = b.time;
  if (Array.isArray(b.items)) {
    order.items = b.items.map(it => ({
      dishId: String(it.dishId || ''),
      dishName: String(it.dishName || '').trim(),
      qty: Number(it.qty) || 1
    }));
  }
  saveData(data);
  res.json(order);
});

app.delete('/api/kitchens/:id/orders/:orderId', (req, res) => {
  const data = loadData();
  const k = data.kitchens[req.params.id];
  if (!k) return res.status(404).json({ error: 'Kitchen not found' });
  k.orders = k.orders.filter(o => o.id !== req.params.orderId);
  saveData(data);
  res.json({ ok: true });
});

// Save entire state (used by bulk voice-parsed operations)
app.post('/api/state', (req, res) => {
  const incoming = req.body;
  if (!incoming || typeof incoming !== 'object') return res.status(400).json({ error: 'Invalid state' });
  const data = loadData();
  if (incoming.activeKitchenId) data.activeKitchenId = String(incoming.activeKitchenId);
  if (incoming.kitchens && typeof incoming.kitchens === 'object') {
    data.kitchens = incoming.kitchens;
  }
  saveData(data);
  res.json({ ok: true });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`RasoiFlow running on port ${PORT}`);
});

module.exports = app;
