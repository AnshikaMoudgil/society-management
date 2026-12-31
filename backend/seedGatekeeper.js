/**
 * Idempotent CLI script to create ONE Gatekeeper account in Firebase Auth & Firestore.
 * Run manually only in development:
 *   cd backend && node seedGatekeeper.js
 *
 * Does NOT touch existing Primary or Secondary accounts.
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

function initAdmin() {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || './serviceAccountKey.json').trim();
  const resolved = path.isAbsolute(raw) ? raw : path.resolve(__dirname, raw);
  const serviceAccount = raw.startsWith('{')
    ? JSON.parse(raw)
    : JSON.parse(fs.readFileSync(resolved, 'utf8'));

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

async function seedGatekeeper() {
  initAdmin();
  const auth = admin.auth();
  const db = admin.firestore();

  const email = process.env.DEMO_GATEKEEPER_EMAIL || 'gatekeeper.demo@example.com';
  const password = process.env.DEMO_GATEKEEPER_PASSWORD || 'SocietyDemo@123';
  const name = process.env.DEMO_GATEKEEPER_NAME || 'Security Staff';
  const phone = process.env.DEMO_GATEKEEPER_PHONE || '9876500003';

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(email);
    console.log(`Gatekeeper Auth user already exists with UID: ${userRecord.uid}`);
  } catch (err) {
    if (err.code === 'auth/user-not-found') {
      userRecord = await auth.createUser({
        email,
        password,
        displayName: name,
      });
      console.log(`Created Gatekeeper Auth user with UID: ${userRecord.uid}`);
    } else {
      throw err;
    }
  }

  const userRef = db.collection('users').doc(userRecord.uid);
  const existingDoc = await userRef.get();
  if (existingDoc.exists) {
    console.log(`Firestore users/${userRecord.uid} already exists (preserving existing record).`);
  } else {
    await userRef.set({
      name,
      email,
      phone,
      userType: 'gatekeeper',
      isActive: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.log(`Created Firestore users/${userRecord.uid} profile.`);
  }

  process.exit(0);
}

seedGatekeeper().catch((err) => {
  console.error('Failed to seed Gatekeeper:', err.message);
  process.exit(1);
});
