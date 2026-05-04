const express = require('express');
const axios = require('axios');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const connectDB = require('../db');
const { SWS } = require('../schemas');
const { SYSTEM_SECRET, SYNC_ENGINE_URL } = require('../config');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 4000;

// 🔐 Phase 2: JWT Middleware
const authenticate = (req, res, next) => {
    const token = req.headers['authorization']?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Unauthorized: No token provided' });
    
    jwt.verify(token, SYSTEM_SECRET, (err, decoded) => {
        if (err) return res.status(403).json({ error: 'Forbidden: Invalid token' });
        req.system = decoded;
        next();
    });
};

// 🔐 Phase 2: Sign token for outgoing requests
const signToken = () => jwt.sign({ source: 'SWS' }, SYSTEM_SECRET, { expiresIn: '1m' });

// 🔐 Layer 3: Idempotency
const processed = new Map();

// ✅ USER UPDATE
app.post('/update', async (req, res) => {
    try {
        const data = req.body;
        const { ubid } = data;
        if (!ubid) return res.status(400).json({ error: 'UBID required' });

        // Idempotency
        const idKey = `${ubid}-SWS`;
        if (processed.get(idKey) && (Date.now() - processed.get(idKey)) < 5000) {
            return res.json({ message: 'Already processed (idempotent)' });
        }
        processed.set(idKey, Date.now());

        // 🧠 MongoDB Upsert with Conflict Detection
        const existing = await SWS.findOne({ ubid });
        const isNew = !existing;

        if (existing && new Date(data.updatedAt) <= existing.updatedAt) {
            return res.json({ message: 'Old data ignored (conflict)', ubid });
        }

        await SWS.findOneAndUpdate({ ubid }, data, { upsert: true, new: true });

        // Notify sync engine with JWT
        await axios.post(`${SYNC_ENGINE_URL}/sync`, {
            source: 'SWS',
            payload: data
        }, {
            headers: { Authorization: `Bearer ${signToken()}` }
        });

        res.json({
            message: isNew ? 'SWS: New record created' : 'SWS: Record updated',
            ubid,
            isNew
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Internal error' });
    }
});

// ✅ FROM SYNC ENGINE (Phase 2: Authenticated)
app.post('/internal/apply', authenticate, async (req, res) => {
    try {
        const { payload } = req.body;
        const existing = await SWS.findOne({ ubid: payload.ubid });
        
        if (!existing || new Date(payload.updatedAt) > existing.updatedAt) {
            await SWS.findOneAndUpdate({ ubid: payload.ubid }, payload, { upsert: true });
            return res.json({ message: 'Applied to SWS' });
        }
        res.json({ message: 'Conflict ignored' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ✅ Data endpoints
app.get('/data', async (req, res) => res.json(await SWS.find({})));
app.get('/check/:ubid', async (req, res) => {
    const record = await SWS.findOne({ ubid: req.params.ubid });
    res.json({ exists: !!record, record });
});

connectDB('samanvay_sws').then(() => {
    app.listen(PORT, () => console.log(`SWS running on ${PORT} [MongoDB]`));
});