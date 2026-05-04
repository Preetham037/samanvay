module.exports = {
    SYSTEM_SECRET: process.env.SYSTEM_SECRET || 'samanvay-hyper-secure-secret-2026',
    SYNC_ENGINE_URL: process.env.SYNC_ENGINE_URL || 'http://localhost:6060',
    MONGO_URI: process.env.MONGO_URI || 'mongodb://localhost:27017',

    // 🛡️ Twilio Config (Environment Variables)
    TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
    TWILIO_VERIFY_SID: process.env.TWILIO_VERIFY_SID
};
