# 🔄 Samanvay — Bi-Directional Interoperability Engine

**Samanvay** is a production-grade interoperability engine designed for real-time, bi-directional data synchronization between a **State Wide System (SWS)** and multiple **Departmental Systems**. It uses **UBID (Universal Business ID)** as the primary bridge identifier and is secured by **Twilio SMS Authentication**.

---

## 🚀 Key Features

*   **🔐 Secure Twilio Login:** Professional OTP-based authentication using Indian mobile numbers, powered by Twilio Verify API.
*   **🔗 Universal Bridge Identifier (UBID):** A standardized 18-character format (`AAA-AAA-AAA-000000`) that links records across all 6 microservices.
*   **🔄 Bi-Directional Sync:** Real-time propagation of updates from SWS to all 5 departments, and instant sync-back from departments to SWS.
*   **🔀 Intelligent Schema Translation:** Handles diverse architectural formats (e.g., `address` ↔ `locality` ↔ `region`) automatically via the Sync Engine.
*   **🛡️ Production-Grade Reliability:**
    *   **MongoDB Persistence:** All data is stored in dedicated MongoDB databases for scalability.
    *   **Redis Message Queuing:** Uses Redis (BullMQ) for resilient, asynchronous broadcasting with automatic retry logic.
    *   **JWT Security:** All internal node-to-node communication is signed and verified using JSON Web Tokens.
*   **📊 Premium Admin Dashboard:**
    *   **Conflict Resolution Center:** Dedicated interface for monitoring and managing data consistency.
    *   **Live Data View:** Auto-cycling view of all system states.
    *   **Full Audit Trail:** Centralized MongoDB-backed logging of all system transactions.
    *   **🤖 AI Duplicate Detection:** Integrated fuzzy-matching logic to automatically flag potential duplicates.
    *   **🐳 Docker Ready:** Full containerization support with `docker-compose` for instant deployment.

---

## 🏗 System Architecture

The engine consists of 7 independent Node.js microservices:
1.  **Sync Engine (Port 6060):** The central hub managing Redis queues, JWT issuance, and Twilio authentication.
2.  **SWS (Port 4000):** State Wide System (MongoDB).
3.  **Dept 1-5 (Ports 4001–4005):** Departmental systems with unique data schemas (MongoDB).

---

## 🛠 Installation & Setup

### 1. Prerequisites
Ensure **MongoDB** and **Redis** are running on your system:
```bash
brew services start mongodb-community
brew services start redis
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Start all Microservices
Open a terminal for the Sync Engine:
```bash
node sync-engine/server.js
```
Open a second terminal for the data nodes:
```bash
npm run sws & npm run dept1 & npm run dept2 & npm run dept3 & npm run dept4 & npm run dept5
```

### 4. Launch the Dashboard
```bash
npx serve frontend
```

---

## 📂 Tech Stack
*   **Database:** MongoDB (Mongoose)
*   **Messaging:** Redis (Bull)
*   **Security:** JWT & Twilio Verify API
*   **Backend:** Node.js, Express, Axios
*   **Frontend:** Vanilla JS, CSS3 (Glassmorphism), HTML5

---

## 📝 Usage Guide
1.  **Login:** Access `http://localhost:3000/login.html`. Enter an Indian mobile number. 
    *   *Note: If using an unverified number in Twilio Trial, use Demo OTP: `123456`.*
2.  **Generate UBID:** Click the ⚡ Generate button in the dashboard.
3.  **Push Update:** Enter entity details and select a department to trigger a system-wide synchronization.
4.  **Monitor Audit:** Check the Audit Trail at the bottom to see your request propagate through the Redis queue.