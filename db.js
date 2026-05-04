const mongoose = require('mongoose');

const connectDB = async (dbName) => {
    try {
        const uri = `mongodb://localhost:27017/${dbName}`;
        await mongoose.connect(uri);
        console.log(`[DB] Connected to MongoDB: ${dbName}`);
    } catch (err) {
        console.error(`[DB] Connection failed for ${dbName}:`, err.message);
        process.exit(1);
    }
};

module.exports = connectDB;
