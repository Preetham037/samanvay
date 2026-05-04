const express = require('express');
const axios = require('axios');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const connectDB = require('../db');
const { SYSTEM_SECRET, SYNC_ENGINE_URL } = require('../config');
const schemas = require('../schemas');

// Config based on environment or passed args
const DEPT_ID = process.argv[2] || 'DEPT1';
const PORT = process.argv[3] || 4001;
const MODEL = schemas[DEPT_ID];

const app = express();
app.use(cors());
app.use(express.json());

// 🔐 Phase 2: JWT
const authenticate = (req, res, next) => {
    const token = req.headers['authorization']?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token' });
    jwt.verify(token, SYSTEM_SECRET, (err) => {
        if (err) return res.status(403).json({ error: 'Invalid' });
        next();
    });
};

const signToken = () => jwt.sign({ source: DEPT_ID }, SYSTEM_SECRET, { expiresIn: '1m' });

// ✅ USER UPDATE
app.post('/update', async (req, res) => {
    try {
        const data = req.body;
        const { ubid } = data;
        
        const existing = await MODEL.findOne({ ubid });
        if (existing && new Date(data.updatedAt) <= existing.updatedAt) {
            return res.json({ message: 'Conflict ignored', ubid });
        }

        await MODEL.findOneAndUpdate({ ubid }, data, { upsert: true });

        await axios.post(`${SYNC_ENGINE_URL}/sync`, { source: DEPT_ID, payload: data }, {
            headers: { Authorization: `Bearer ${signToken()}` }
        });

        res.json({ message: `${DEPT_ID}: Processed`, ubid });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ✅ INTERNAL APPLY
app.post('/internal/apply', authenticate, async (req, res) => {
    try {
        const { payload } = req.body;
        const existing = await MODEL.findOne({ ubid: payload.ubid });
        if (!existing || new Date(payload.updatedAt) > existing.updatedAt) {
            await MODEL.findOneAndUpdate({ ubid: payload.ubid }, payload, { upsert: true });
        }
        res.json({ message: `Applied to ${DEPT_ID}` });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/data', async (req, res) => res.json(await MODEL.find({})));

connectDB(`samanvay_${DEPT_ID.toLowerCase()}`).then(() => {
    app.listen(PORT, () => console.log(`${DEPT_ID} running on ${PORT} [MongoDB]`));
});
