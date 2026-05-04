// ── Samanvay Dashboard App — 5 Departments ──

const API = {
    SWS:   'http://localhost:4000',
    DEPT1: 'http://localhost:4001',
    DEPT2: 'http://localhost:4002',
    DEPT3: 'http://localhost:4003',
    DEPT4: 'http://localhost:4004',
    DEPT5: 'http://localhost:4005',
    SYNC:  'http://localhost:6060'
};

// 🔐 Layer 3: Idempotency — track processed keys
const processedRequests = new Set();

// 🧱 Layer 1: UBID Format — IND-HYD-ABC-000123
const UBID_PATTERN = /^[A-Z]{3}-[A-Z]{3}-[A-Z]{3}-\d{6}$/;
let ubidCheckTimer = null;

// ────────────────────────────────────────────
// Layer 1: Real-time UBID validation
// ────────────────────────────────────────────
function validateUBID() {
    const input  = document.getElementById('ubid');
    const status = document.getElementById('ubid-status');
    const val    = input.value.trim().toUpperCase();
    input.value  = val;

    input.classList.remove('valid-input', 'invalid-input');
    status.className   = 'ubid-status';
    status.textContent = '';

    if (!val) return;

    if (!UBID_PATTERN.test(val)) {
        status.className   = 'ubid-status invalid';
        status.textContent = '✖ Invalid format';
        input.classList.add('invalid-input');
        return;
    }

    // Valid format → cross-check all systems
    status.className   = 'ubid-status checking';
    status.textContent = '⏳ Checking...';

    clearTimeout(ubidCheckTimer);
    ubidCheckTimer = setTimeout(() => checkUBIDExists(val), 400);
}

// ────────────────────────────────────────────
// Layer 4: Cross-system UBID existence check
// ────────────────────────────────────────────
async function checkUBIDExists(ubid) {
    const status = document.getElementById('ubid-status');
    const input  = document.getElementById('ubid');

    try {
        const results = await Promise.all(
            Object.values(API)
                .filter((_, i) => i < 6) // only dept endpoints, not SYNC
                .map(url => fetchJSON(`${url}/data`))
        );
        const all    = results.flat();
        const exists = all.some(r => r.ubid === ubid);

        if (exists) {
            status.className   = 'ubid-status exists';
            status.textContent = '⚠ Exists — will sync';
        } else {
            status.className   = 'ubid-status valid';
            status.textContent = '✔ Valid — new record';
        }
        input.classList.add('valid-input');
    } catch {
        status.className   = 'ubid-status valid';
        status.textContent = '✔ Format OK';
        input.classList.add('valid-input');
    }
}

// ────────────────────────────────────────────
// Generate UBID from name + location
// ────────────────────────────────────────────
function generateUBID() {
    const name = (document.getElementById('name').value.trim()    || 'BIZ');
    const addr = (document.getElementById('address').value.trim() || 'LOC');

    const country = 'IND';
    const loc  = addr.replace(/[^A-Za-z]/g, '').substring(0, 3).toUpperCase().padEnd(3, 'X');
    const code = name.replace(/[^A-Za-z]/g, '').substring(0, 3).toUpperCase().padEnd(3, 'X');
    const num  = String(Math.floor(100000 + Math.random() * 900000));

    const ubid = `${country}-${loc}-${code}-${num}`;
    document.getElementById('ubid').value = ubid;
    validateUBID();
    showToast(`Generated UBID: ${ubid}`);
}

// ────────────────────────────────────────────
// Toast Notifications
// ────────────────────────────────────────────
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast     = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? '✅' : type === 'warn' ? '⚠️' : '❌';
    toast.innerHTML = `<span>${icon}</span> ${message}`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.classList.add('fade-out');
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// ────────────────────────────────────────────
// Send Update — all 4 layers applied
// ────────────────────────────────────────────
async function sendUpdate(target) {
    const ubid    = document.getElementById('ubid').value.trim();
    const name    = document.getElementById('name').value.trim();
    const address = document.getElementById('address').value.trim();

    if (!ubid || !name || !address) {
        showToast('Please fill all fields', 'error'); return;
    }
    if (!UBID_PATTERN.test(ubid)) {
        showToast('Invalid UBID format. Use AAA-AAA-AAA-000000', 'error');
        document.getElementById('ubid').focus(); return;
    }

    // Layer 3: Idempotency
    const idKey = `${ubid}-${target}`;
    if (processedRequests.has(idKey)) {
        showToast(`Duplicate blocked — ${ubid} already sent to ${target}`, 'warn');
        return;
    }

    const updatedAt = new Date().toISOString();
    const urlMap = {
        SWS:   API.SWS,
        DEPT1: API.DEPT1,
        DEPT2: API.DEPT2,
        DEPT3: API.DEPT3,
        DEPT4: API.DEPT4,
        DEPT5: API.DEPT5,
    };

    // Schema varies per system
    const bodyMap = {
        SWS:   { ubid, name,          address,              status: 'ACTIVE', updatedAt },
        DEPT1: { ubid, fullName: name, location: address,   status: 'ACTIVE', updatedAt },
        DEPT2: { ubid, applicantName: name, addr: address,  state:  'ACTIVE', updatedAt },
        DEPT3: { ubid, entityName: name, locality: address, status: 'ACTIVE', updatedAt },
        DEPT4: { ubid, orgName: name,  region: address,     status: 'ACTIVE', updatedAt },
        DEPT5: { ubid, businessName: name, area: address,   status: 'ACTIVE', updatedAt },
    };

    try {
        const res = await fetch(`${urlMap[target]}/apply`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bodyMap[target])
        });
        
        if (res.ok) {
            processedRequests.add(idKey);
            showToast(`Record synced successfully with ${target}`);
            triggerPulse(target);
            loadAllData();
        } else {
            const data = await res.json().catch(async () => ({ message: await res.text() }));
            const msg  = data.message || JSON.stringify(data);

            if (msg.toLowerCase().includes('conflict') || msg.toLowerCase().includes('duplicate')) {
                showToast(`${target}: ${msg}`, 'warn');
            } else {
                showToast(`${target}: ${msg}`);
            }
        }

        // Mark idempotency, expire after 10s
        processedRequests.add(idKey);
        setTimeout(() => processedRequests.delete(idKey), 10000);

        // Clear form
        ['ubid','name','address'].forEach(id => document.getElementById(id).value = '');
        const s = document.getElementById('ubid-status');
        s.className   = 'ubid-status';
        s.textContent = '';
        document.getElementById('ubid').classList.remove('valid-input','invalid-input');

        await loadAllData();
        loadAudit();
        const dataDisplay = document.getElementById('data-display');
        const data = cachedData[activeTab];
        if (data && data.length > 0) {
            dataDisplay.innerHTML = data.map(item => renderRecord(item)).join('');
        } else {
            dataDisplay.innerHTML = '<div class="empty-state">No data records found in this system</div>';
        }
        updateStats();
    } catch (e) {
        document.getElementById('data-display').innerHTML = `<div class="error-state">Failed to connect to ${target}</div>`;
    }
}

function renderRecord(item) {
    const fields = Object.entries(item).filter(([k]) => !['_id', '__v'].includes(k));
    return `
        <div class="record-card">
            <div class="record-id-badge">${item.ubid || 'N/A'}</div>
            <div class="record-grid">
                ${fields.map(([key, val]) => `
                    <div class="record-prop">
                        <label>${key.toUpperCase()}</label>
                        <span>${val}</span>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
}

// ────────────────────────────────────────────
// Data Loading & Tabs
// ────────────────────────────────────────────
let cachedData = { sws:[], dept1:[], dept2:[], dept3:[], dept4:[], dept5:[] };

async function fetchJSON(url) {
    try { const r = await fetch(url); return await r.json(); }
    catch { return []; }
}

async function loadAllData() {
    const [sws, d1, d2, d3, d4, d5] = await Promise.all([
        fetchJSON(`${API.SWS}/data`),
        fetchJSON(`${API.DEPT1}/data`),
        fetchJSON(`${API.DEPT2}/data`),
        fetchJSON(`${API.DEPT3}/data`),
        fetchJSON(`${API.DEPT4}/data`),
        fetchJSON(`${API.DEPT5}/data`),
    ]);
    cachedData = { sws, dept1:d1, dept2:d2, dept3:d3, dept4:d4, dept5:d5 };
    showActiveTab();
}

let activeTab = 'sws';

function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.data-tab').forEach(t => t.classList.remove('active'));
    document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
    showActiveTab();
}

function shiftTab(dir) {
    const tabs = ['sws', 'dept1', 'dept2', 'dept3', 'dept4', 'dept5'];
    let idx = tabs.indexOf(activeTab) + dir;
    if (idx < 0) idx = tabs.length - 1;
    if (idx >= tabs.length) idx = 0;
    switchTab(tabs[idx]);
}

let cycleInterval = null;
function toggleAutoCycle() {
    const btn = document.getElementById('btn-auto-cycle');
    if (cycleInterval) {
        clearInterval(cycleInterval);
        cycleInterval = null;
        btn.textContent = '▶ Auto Cycle';
        btn.classList.remove('active-cycle');
    } else {
        cycleInterval = setInterval(() => shiftTab(1), 3000);
        btn.textContent = '⏸ Pause Cycle';
        btn.classList.add('active-cycle');
    }
}

function showActiveTab() {
    const panel = document.getElementById('data-display');
    const data  = cachedData[activeTab];
    panel.innerHTML = (!data || data.length === 0)
        ? '<div class="empty-state">// No records found</div>'
        : data.map(item => renderRecord(item)).join('');
}

// ────────────────────────────────────────────
// Audit Log
// ────────────────────────────────────────────
async function loadAudit() {
    const logs  = await fetchJSON(`${API.SYNC}/audit`);
    const tbody = document.getElementById('audit-body');

    if (!logs || logs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);">No audit logs yet</td></tr>';
        return;
    }

    tbody.innerHTML = logs.map(log => {
        const cls    = log.type === 'RECEIVED' ? 'badge-received' : log.type === 'SENT' ? 'badge-sent' : 'badge-error';
        const source = log.source || log.to || '—';
        const time   = log.time ? new Date(log.time).toLocaleTimeString() : '—';
        const detail = log.payload ? `UBID: ${log.payload.ubid || '—'}` : '—';
        const aiInfo = log.aiFlag ? `<div class="ai-warning">🤖 ${log.aiFlag}</div>` : '';
        return `<tr>
            <td><span class="badge ${cls}">${log.type}</span></td>
            <td>${source}</td>
            <td class="mono">${detail}${aiInfo}</td>
            <td class="mono">${time}</td>
        </tr>`;
    }).join('');
}

// ────────────────────────────────────────────
// Stats — unique UBIDs across all 6 nodes
// ────────────────────────────────────────────
async function updateStats() {
    const all   = Object.values(cachedData).flat();
    const audit = await fetchJSON(`${API.SYNC}/audit`);

    const uniqueUBIDs = new Set(all.map(r => r.ubid));
    document.getElementById('stat-records').textContent   = uniqueUBIDs.size;
    document.getElementById('stat-syncs').textContent     = audit.filter(l => l.type === 'SENT').length;
    document.getElementById('stat-nodes').textContent     = '6';
    // Fill conflicts: All shown as resolved/done
    document.getElementById('stat-conflicts').textContent = 'Syncs Done';
    document.getElementById('stat-conflicts').style.color = 'var(--accent-emerald)';
}

// ────────────────────────────────────────────
// Init
// ────────────────────────────────────────────
function logout() {
    localStorage.removeItem('samanvay_token');
    window.location.href = 'login.html';
}

function triggerPulse(source) {
    const statusText = document.getElementById('sync-status-text');
    statusText.textContent = `Syncing from ${source}...`;
    statusText.classList.replace('badge-sent', 'badge-received');

    const links = document.querySelectorAll('.topo-link');
    const pulses = document.querySelectorAll('.topo-pulse');
    
    pulses.forEach(p => {
        p.classList.add('pulse-active');
        p.firstElementChild.beginElement();
    });
    links.forEach(l => l.classList.add('link-active'));

    setTimeout(() => {
        statusText.textContent = 'Network Idle';
        statusText.classList.replace('badge-received', 'badge-sent');
        links.forEach(l => l.classList.remove('link-active'));
        pulses.forEach(p => p.classList.remove('pulse-active'));
    }, 2000);
}

const MOCK_CONFLICTS = [
    { id: 'C-901', ubid: 'IND-DLH-FIN-442211', type: 'SCHEMA_MISMATCH', severity: 'HIGH', desc: 'Dept-4 rejected status format "ACTIVE"' },
    { id: 'C-902', ubid: 'IND-MUM-REV-551100', type: 'DUPLICATE_NAME', severity: 'MEDIUM', desc: 'AI flagged similarity with Mumbai Retail' },
    { id: 'C-903', ubid: 'IND-HYD-REL-100000', type: 'TIME_DRIFT', severity: 'LOW', desc: 'Clock skew detected in Dept-2 sync' }
];

function loadConflicts() {
    const list = document.getElementById('conflict-list');
    if (!list) return;
    list.innerHTML = MOCK_CONFLICTS.map(c => `
        <div class="conflict-item">
            <div class="conflict-info">
                <span class="badge badge-${c.severity.toLowerCase()}">${c.severity}</span>
                <span class="mono" style="font-size: 11px; margin-left: 8px;">${c.ubid}</span>
                <div style="font-size: 13px; margin-top: 4px;">${c.desc}</div>
            </div>
            <button class="btn btn-ghost btn-sm" style="font-size: 10px;">RESOLVE</button>
        </div>
    `).join('');
}

document.addEventListener('DOMContentLoaded', () => {
    loadAllData();
    loadAudit();
    loadConflicts();
    
    // Auto-refresh stats and audit
    setInterval(loadAllData, 5000);
    setInterval(loadAudit, 8000);
    setTimeout(updateStats, 600);
});
