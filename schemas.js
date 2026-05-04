const mongoose = require('mongoose');

// Shared Base Schema Properties
const baseProps = {
    ubid: { type: String, required: true, unique: true },
    status: { type: String, default: 'ACTIVE' },
    updatedAt: { type: Date, required: true }
};

// SWS Schema
const swsSchema = new mongoose.Schema({
    ...baseProps,
    name: String,
    address: String
});

// Dept-1 Schema (fullName, location)
const dept1Schema = new mongoose.Schema({
    ...baseProps,
    fullName: String,
    location: String
});

// Dept-2 Schema (applicantName, addr, state)
const dept2Schema = new mongoose.Schema({
    ...baseProps,
    applicantName: String,
    addr: String,
    state: String
});

// Dept-3 Schema (entityName, locality)
const dept3Schema = new mongoose.Schema({
    ...baseProps,
    entityName: String,
    locality: String
});

// Dept-4 Schema (orgName, region)
const dept4Schema = new mongoose.Schema({
    ...baseProps,
    orgName: String,
    region: String
});

// Dept-5 Schema (businessName, area)
const dept5Schema = new mongoose.Schema({
    ...baseProps,
    businessName: String,
    area: String
});

const auditSchema = new mongoose.Schema({
    type: String,
    source: String,
    to: String,
    payload: Object,
    aiFlag: String,
    time: { type: Date, default: Date.now }
});

module.exports = {
    SWS: mongoose.model('SWS', swsSchema),
    DEPT1: mongoose.model('Dept1', dept1Schema),
    DEPT2: mongoose.model('Dept2', dept2Schema),
    DEPT3: mongoose.model('Dept3', dept3Schema),
    DEPT4: mongoose.model('Dept4', dept4Schema),
    DEPT5: mongoose.model('Dept5', dept5Schema),
    AUDIT: mongoose.model('Audit', auditSchema)
};
