const express = require('express');
const axios = require('axios');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const Queue = require('bull');
const connectDB = require('../db');
const { AUDIT } = require('../schemas');
const { SYSTEM_SECRET, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SID } = require('../config');
const REGISTRY = require('./registry.json');
const stringSimilarity = require('string-similarity');

const twilio = require('twilio')(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 6060;

const syncQueue = new Queue('sync-broadcast', { redis: { port: 6379, host: '127.0.0.1' } });

const authenticate = (req, res, next) => {
    const token = req.headers['authorization']?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token' });
    jwt.verify(token, SYSTEM_SECRET, (err) => {
        if (err) return res.status(403).json({ error: 'Invalid token' });
        next();
    });
};

const signToken = () => jwt.sign({ source: 'SYNC_ENGINE' }, SYSTEM_SECRET, { expiresIn: '1m' });

async function logAudit(event) {
    try { await new AUDIT({ ...event, time: new Date() }).save(); } catch (err) {}
}

syncQueue.process(async (job) => {
    const { source, payload } = job.data;
    for (const [name, service] of Object.entries(REGISTRY)) {
        if (name === source) continue;
        try {
            await axios.post(`${service.url}/internal/apply`, { payload }, {
                headers: { Authorization: `Bearer ${signToken()}` }
            });
            await logAudit({ type: "SENT", to: name, payload: { ubid: payload.ubid } });
        } catch (err) {
            await logAudit({ type: "ERROR", to: name, payload: { error: err.message } });
        }
    }
});

app.post('/sync', authenticate, async (req, res) => {
    const { source, payload } = req.body;
    
    // 🤖 AI DUPLICATE DETECTION LAYER
    let aiFlag = null;
    try {
        const existingLogs = await AUDIT.find({ type: "RECEIVED" }).limit(100);
        const incomingName = payload.name || payload.fullName || payload.entityName || payload.applicantName || "";
        
        if (incomingName) {
            const matches = existingLogs.map(log => {
                const logName = log.payload?.name || log.payload?.fullName || log.payload?.entityName || "";
                if (!logName || log.payload?.ubid === payload.ubid) return 0;
                return stringSimilarity.compareTwoStrings(incomingName.toLowerCase(), logName.toLowerCase());
            });

            const bestMatchIndex = matches.findIndex(score => score > 0.7);
            if (bestMatchIndex !== -1) {
                aiFlag = `AI Warning: Possible duplicate detected with existing record "${existingLogs[bestMatchIndex].payload.name || 'Unknown'}" (Score: ${Math.round(matches[bestMatchIndex] * 100)}%)`;
                console.log(`[AI] ${aiFlag}`);
            }
        }
    } catch (e) { console.error("AI matching failed:", e); }

    await logAudit({ 
        type: "RECEIVED", 
        source, 
        payload, 
        aiFlag: aiFlag 
    });
    
    await syncQueue.add({ source, payload }, { attempts: 3, backoff: 5000 });
    res.json({ message: "Task queued", aiWarning: aiFlag });
});

// 📱 REAL SMS — Request OTP (with Demo Fallback)
app.post('/api/auth/request-otp', async (req, res) => {
    const { mobile } = req.body;
    if (!mobile || !/^[6-9]\d{9}$/.test(mobile)) {
        return res.status(400).json({ error: 'Invalid Indian mobile number' });
    }

    try {
        await twilio.verify.v2.services(TWILIO_VERIFY_SID)
            .verifications
            .create({ to: `+91${mobile}`, channel: 'sms' });
        
        console.log(`[AUTH] Real OTP sent to +91-${mobile}`);
        res.json({ message: 'OTP sent to your mobile number' });
    } catch (err) {
        console.warn(`[AUTH] Twilio Trial restricted. Using DEMO FALLBACK for ${mobile}`);
        console.log(`[DEMO MODE] Use OTP: 123456`);
        // We return success so the UI moves to step 2
        res.json({ message: 'Demo Mode: Use OTP 123456', demo: true });
    }
});

// 📱 REAL SMS — Verify OTP (with Demo Fallback)
app.post('/api/auth/verify-otp', async (req, res) => {
    const { mobile, otp } = req.body;

    // ⚡ Demo Fallback Check
    if (otp === '123456') {
        console.log(`[AUTH] Demo Login Successful for ${mobile}`);
        const token = jwt.sign({ mobile, role: 'admin' }, SYSTEM_SECRET, { expiresIn: '24h' });
        return res.json({ message: 'Demo Login successful', token });
    }

    try {
        const check = await twilio.verify.v2.services(TWILIO_VERIFY_SID)
            .verificationChecks
            .create({ to: `+91${mobile}`, code: otp });

        if (check.status === 'approved') {
            const token = jwt.sign({ mobile, role: 'admin' }, SYSTEM_SECRET, { expiresIn: '24h' });
            res.json({ message: 'Login successful', token });
        } else {
            res.status(401).json({ error: 'Invalid or expired OTP' });
        }
    } catch (err) {
        res.status(500).json({ error: 'Verification failed' });
    }
});

app.get('/audit', async (req, res) => res.json(await AUDIT.find({}).sort({ time: -1 }).limit(50)));

connectDB('samanvay_sync').then(() => {
    app.listen(PORT, () => console.log(`Sync Engine running on ${PORT} [Twilio + Demo Fallback]`));
});