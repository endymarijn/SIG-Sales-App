// ============================================================
// backend/server.js — SIG Sales App backend (Express + MongoDB)
//
// Starten:
//   1. cd backend
//   2. Kopieer .env.example naar .env en vul je MongoDB URI in
//   3. npm install
//   4. npm start  (of: npm run dev voor auto-herladen)
//
// Draait op http://localhost:3001
// ============================================================

require('dotenv').config();
const express    = require('express');
const cors       = require('cors');
const mongoose   = require('mongoose');

const app  = express();
const PORT = process.env.PORT || 3001;

// ─── CORS ───
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5500').split(',').map(o => o.trim());
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error('Niet toegestaan door CORS: ' + origin));
  },
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization'],
}));
app.use(express.json({ limit: '2mb' }));

// ─── MONGODB VERBINDING ───
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ Verbonden met MongoDB Atlas'))
  .catch(err => { console.error('❌ MongoDB verbinding mislukt:', err.message); process.exit(1); });

// ─── SCHEMAS ───

// Afspraken (per gebruiker, hele lijst opslaan)
const AfspraakBulkSchema = new mongoose.Schema({
  email:     { type: String, required: true, unique: true },
  list:      { type: Array,  default: [] },
  updatedAt: { type: Date,   default: Date.now },
});
const AfspraakBulk = mongoose.model('AfspraakBulk', AfspraakBulkSchema);

// Leads (apart bijgehouden voor analyse)
const LeadSchema = new mongoose.Schema({
  email:       String,                  // verkoper email
  naam:        String,                  // klantnaam
  adres:       String,
  postcode:    String,
  telefoon:    String,
  product:     String,                  // TB / WP / ZP
  status:      { type: String, default: 'nieuw' },
  omzet:       Number,
  commissie:   Number,
  situatieData: mongoose.Schema.Types.Mixed,
  notities:    String,
  gcal_id:     String,
  datum:       String,
  savedAt:     { type: Date, default: Date.now },
}, { strict: false });                  // extra velden toegestaan
const Lead = mongoose.model('Lead', LeadSchema);

// ─── ROUTES ───

// Health check (gebruikt door api.js om backend te detecteren)
app.get('/health', (_, res) => res.json({ ok: true, ts: Date.now() }));

// GET alle afspraken van een gebruiker
app.get('/api/afspraken', async (req, res) => {
  try {
    const { email } = req.query;
    if (!email) return res.status(400).json({ error: 'email verplicht' });
    const doc = await AfspraakBulk.findOne({ email });
    res.json({ data: doc?.list || [] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT volledige lijst afspraken vervangen (sync met localStorage)
app.put('/api/afspraken', async (req, res) => {
  try {
    const { email, list } = req.body;
    if (!email || !Array.isArray(list)) return res.status(400).json({ error: 'email en list verplicht' });
    const doc = await AfspraakBulk.findOneAndUpdate(
      { email },
      { list, updatedAt: new Date() },
      { upsert: true, new: true }
    );
    res.json({ ok: true, count: doc.list.length });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST nieuwe lead
app.post('/api/leads', async (req, res) => {
  try {
    const lead = new Lead(req.body);
    await lead.save();
    res.status(201).json({ ok: true, _id: lead._id });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET alle leads (optioneel filter op email verkoper)
app.get('/api/leads', async (req, res) => {
  try {
    const filter = req.query.email ? { email: req.query.email } : {};
    const data = await Lead.find(filter).sort({ savedAt: -1 }).limit(500);
    res.json({ data });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PATCH lead status bijwerken
app.patch('/api/leads/:id', async (req, res) => {
  try {
    const doc = await Lead.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!doc) return res.status(404).json({ error: 'Niet gevonden' });
    res.json({ ok: true, doc });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE lead
app.delete('/api/leads/:id', async (req, res) => {
  try {
    await Lead.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── START ───
app.listen(PORT, () => {
  console.log(`🚀 SIG Sales backend draait op http://localhost:${PORT}`);
  console.log(`   MongoDB: ${process.env.MONGODB_URI ? '✅ URI ingesteld' : '❌ MONGODB_URI ontbreekt in .env'}`);
});
