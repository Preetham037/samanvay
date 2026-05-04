const mongoose = require('mongoose');
const schemas = require('./schemas');
const connectDB = require('./db');

const entities = [
    { name: "Reliance Retail", loc: "HYD", org: "REL", addr: "Hyderabad, Telangana" },
    { name: "Wipro Technologies", loc: "BLR", org: "WIP", addr: "Bangalore, Karnataka" },
    { name: "Tata Motors", loc: "DEL", org: "TAT", addr: "New Delhi, Delhi" },
    { name: "TCS Ltd", loc: "MUM", org: "TCS", addr: "Mumbai, Maharashtra" },
    { name: "Infosys", loc: "CHE", org: "INF", addr: "Chennai, Tamil Nadu" },
    { name: "HCL Tech", loc: "NOI", org: "HCL", addr: "Noida, UP" },
    { name: "Zomato", loc: "GUR", org: "ZOM", addr: "Gurgaon, Haryana" },
    { name: "Swiggy", loc: "BLR", org: "SWI", addr: "Bangalore, Karnataka" },
    { name: "Ola Electric", loc: "CHE", org: "OLA", addr: "Chennai, Tamil Nadu" },
    { name: "SBI Main", loc: "MUM", org: "SBI", addr: "Mumbai, Maharashtra" },
    { name: "HDFC Bank", loc: "HYD", org: "HDF", addr: "Hyderabad, Telangana" },
    { name: "Airtel", loc: "DEL", org: "AIR", addr: "New Delhi, Delhi" },
    { name: "Jio Platforms", loc: "MUM", org: "JIO", addr: "Mumbai, Maharashtra" },
    { name: "Flipkart", loc: "BLR", org: "FLI", addr: "Bangalore, Karnataka" },
    { name: "Mahindra & Mahindra", loc: "PUN", org: "MAH", addr: "Pune, Maharashtra" },
    { name: "Adani Enterprises", loc: "AHE", org: "ADA", addr: "Ahmedabad, Gujarat" },
    { name: "L&T Construction", loc: "CHE", org: "LNT", addr: "Chennai, Tamil Nadu" },
    { name: "Titan Company", loc: "BLR", org: "TIT", addr: "Bangalore, Karnataka" },
    { name: "Asian Paints", loc: "MUM", org: "ASI", addr: "Mumbai, Maharashtra" },
    { name: "Bajaj Auto", loc: "PUN", org: "BAJ", addr: "Pune, Maharashtra" },
    { name: "Britannia", loc: "KOL", org: "BRI", addr: "Kolkata, WB" },
    { name: "ITC Ltd", loc: "KOL", org: "ITC", addr: "Kolkata, WB" },
    { name: "Sun Pharma", loc: "MUM", org: "SUN", addr: "Mumbai, Maharashtra" },
    { name: "Vedanta", loc: "GOA", org: "VED", addr: "Panaji, Goa" },
    { name: "Wipro GE Health", loc: "BLR", org: "GEH", addr: "Bangalore, Karnataka" },
    { name: "Paytm", loc: "NOI", org: "PAY", addr: "Noida, UP" },
    { name: "Razorpay", loc: "BLR", org: "RAZ", addr: "Bangalore, Karnataka" },
    { name: "Byju's", loc: "BLR", org: "BYJ", addr: "Bangalore, Karnataka" },
    { name: "Freshworks", loc: "CHE", org: "FRE", addr: "Chennai, Tamil Nadu" },
    { name: "Zoho Corp", loc: "CHE", org: "ZOH", addr: "Chennai, Tamil Nadu" }
];

async function seed() {
    const timestamp = new Date("2026-05-04T10:00:00Z");

    const tasks = [
        { name: 'samanvay_sws', model: schemas.SWS, transform: (e, ubid) => ({ ubid, name: e.name, address: e.addr, status: 'ACTIVE', updatedAt: timestamp }) },
        { name: 'samanvay_dept1', model: schemas.DEPT1, transform: (e, ubid) => ({ ubid, fullName: e.name, location: e.addr, status: 'ACTIVE', updatedAt: timestamp }) },
        { name: 'samanvay_dept2', model: schemas.DEPT2, transform: (e, ubid) => ({ ubid, applicantName: e.name, addr: e.addr, state: 'ACTIVE', updatedAt: timestamp }) },
        { name: 'samanvay_dept3', model: schemas.DEPT3, transform: (e, ubid) => ({ ubid, entityName: e.name, locality: e.addr, status: 'ACTIVE', updatedAt: timestamp }) },
        { name: 'samanvay_dept4', model: schemas.DEPT4, transform: (e, ubid) => ({ ubid, orgName: e.name, region: e.addr, status: 'ACTIVE', updatedAt: timestamp }) },
        { name: 'samanvay_dept5', model: schemas.DEPT5, transform: (e, ubid) => ({ ubid, businessName: e.name, area: e.addr, status: 'ACTIVE', updatedAt: timestamp }) },
    ];

    for (const task of tasks) {
        console.log(`\n--- Seeding ${task.name} ---`);
        const uri = `mongodb://localhost:27017/${task.name}`;
        const conn = await mongoose.createConnection(uri).asPromise();
        const Model = conn.model(task.model.modelName, task.model.schema);

        await Model.deleteMany({});
        
        const data = entities.map((e, i) => {
            const num = String(100000 + i).padStart(6, '0');
            const ubid = `IND-${e.loc}-${e.org}-${num}`;
            return task.transform(e, ubid);
        });

        await Model.insertMany(data);
        console.log(`✅ Inserted ${data.length} records into ${task.name}`);
        await conn.close();
    }

    // Seed Audit Logs
    console.log(`\n--- Seeding Audit Logs ---`);
    const auditConn = await mongoose.createConnection('mongodb://localhost:27017/samanvay_sync').asPromise();
    const AuditModel = auditConn.model(schemas.AUDIT.modelName, schemas.AUDIT.schema);
    await AuditModel.deleteMany({});
    
    const auditData = entities.slice(0, 10).map((e, i) => ({
        type: "RECEIVED",
        source: "SWS",
        payload: { ubid: `IND-${e.loc}-${e.org}-${String(100000 + i).padStart(6, '0')}`, name: e.name },
        time: new Date(timestamp.getTime() + i * 1000)
    }));
    await AuditModel.insertMany(auditData);
    console.log(`✅ Inserted ${auditData.length} audit logs`);
    await auditConn.close();

    console.log('\n🌟 SEEDING COMPLETE! System is now fully populated.');
    process.exit(0);
}

seed().catch(err => {
    console.error('Seeding failed:', err);
    process.exit(1);
});
