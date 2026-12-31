require('dotenv').config();

const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const admin = require('firebase-admin');
const { v2: cloudinary } = require('cloudinary');

function initFirebaseAdmin() {
  if (admin.apps.length) return;

  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON.trim();
    let parsed;
    if (raw.startsWith('{')) {
      parsed = JSON.parse(raw);
    } else if (raw.endsWith('.json')) {
      const resolvedPath = path.isAbsolute(raw) ? raw : path.resolve(__dirname, raw);
      parsed = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
    } else {
      parsed = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));
    }
    admin.initializeApp({
      credential: admin.credential.cert(parsed),
    });
    return;
  }

  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
    });
    return;
  }

  throw new Error(
    'Firebase Admin credentials missing. Set FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_PROJECT_ID/FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY.'
  );
}

function configureCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Cloudinary environment variables are not configured');
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return { cloudName, apiKey, apiSecret };
}

initFirebaseAdmin();
const db = admin.firestore();

const app = express();
app.use(cors());
app.use(express.json());

async function verifyAuthorizedUser(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    const err = new Error('Missing Authorization Bearer token');
    err.status = 401;
    throw err;
  }

  const idToken = authHeader.slice(7).trim();
  const decoded = await admin.auth().verifyIdToken(idToken);
  const userDoc = await db.collection('users').doc(decoded.uid).get();

  if (!userDoc.exists) {
    const err = new Error('User profile not found');
    err.status = 403;
    throw err;
  }

  const userData = userDoc.data();
  if (userData?.isActive === false) {
    const err = new Error('Account is deactivated');
    err.status = 403;
    throw err;
  }
  if (!['primary', 'secondary', 'gatekeeper'].includes(userData?.userType)) {
    const err = new Error('Unauthorized user role');
    err.status = 403;
    throw err;
  }

  return { uid: decoded.uid, ...userData };
}

function buildFlatKey(tower, flatNumber) {
  const t = String(tower || '').trim().toUpperCase();
  const f = String(flatNumber || '').trim().toUpperCase();
  return t && f ? `${t}__${f}` : '';
}

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'society-hub-media-backend' });
});

app.post('/signVisitorUpload', async (req, res) => {
  try {
    const user = await verifyAuthorizedUser(req);
    if (!['primary', 'gatekeeper'].includes(user.userType)) {
      res.status(403).json({ error: 'Only Admin or Gatekeeper can upload visitor media' });
      return;
    }
    const { cloudName, apiKey, apiSecret } = configureCloudinary();

    const folder = String(req.body?.folder || 'society-hub/visitors').replace(
      /[^a-zA-Z0-9/_-]/g,
      ''
    );
    const timestamp = Math.floor(Date.now() / 1000);
    const type = 'authenticated';

    const signature = cloudinary.utils.api_sign_request(
      { folder, timestamp, type },
      apiSecret
    );

    res.json({ cloudName, apiKey, timestamp, signature, folder, type });
  } catch (error) {
    res.status(error.status || 403).json({ error: error.message });
  }
});

app.post('/getVisitorMediaUrl', async (req, res) => {
  try {
    const user = await verifyAuthorizedUser(req);
    configureCloudinary();

    const publicId = String(req.body?.publicId || '').trim();
    const visitorId = String(req.body?.visitorId || '').trim();

    if (!publicId) {
      res.status(400).json({ error: 'publicId is required' });
      return;
    }

    if (user.userType === 'secondary') {
      if (!visitorId) {
        res.status(403).json({ error: 'visitorId is required for resident media access' });
        return;
      }
      const visitorSnap = await db.collection('visitors').doc(visitorId).get();
      if (!visitorSnap.exists) {
        res.status(404).json({ error: 'Visitor record not found' });
        return;
      }
      const vData = visitorSnap.data();
      const residentFlatKey = user.flatKey || buildFlatKey(user.tower, user.flatNumber);
      if (!residentFlatKey || vData.flatKey !== residentFlatKey) {
        res.status(403).json({ error: 'Unauthorized cross-flat media access' });
        return;
      }
      if (vData.visitorPhotoPath !== publicId) {
        res.status(403).json({ error: 'Residents cannot access private ID documents' });
        return;
      }
    } else if (visitorId) {
      const visitorSnap = await db.collection('visitors').doc(visitorId).get();
      if (!visitorSnap.exists) {
        res.status(404).json({ error: 'Visitor record not found' });
        return;
      }
      const vData = visitorSnap.data();
      const allowedPaths = [
        vData?.visitorPhotoPath,
        vData?.idProofFrontPath,
        vData?.idProofBackPath,
      ].filter(Boolean);
      if (!allowedPaths.includes(publicId)) {
        res.status(403).json({ error: 'Media asset does not belong to this visitor record' });
        return;
      }
    }

    const expiresAt = Math.floor(Date.now() / 1000) + 300; // 5-minute short-lived URL
    const signedUrl = cloudinary.url(publicId, {
      type: 'authenticated',
      sign_url: true,
      secure: true,
      expires_at: expiresAt,
      format: 'jpg',
    });

    res.json({ signedUrl, expiresInSeconds: 300 });
  } catch (error) {
    res.status(error.status || 403).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 10000;

async function verifyPrimaryAdmin(req) {
  const user = await verifyAuthorizedUser(req);
  if (user.userType !== 'primary') {
    const err = new Error('Only Primary Admin users can perform this action');
    err.status = 403;
    throw err;
  }
  return user;
}

app.post('/amenities/rejectRequest', async (req, res) => {
  try {
    const adminUser = await verifyPrimaryAdmin(req);
    const { requestId, rejectionReason } = req.body || {};
    const reason = String(rejectionReason || '').trim();
    if (!requestId || !reason) {
      res.status(400).json({ error: 'requestId and rejectionReason are required' });
      return;
    }

    const reqRef = db.collection('amenityRequests').doc(requestId);
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(reqRef);
      if (!snap.exists) throw new Error('Request not found');
      if (snap.data().status !== 'Pending') throw new Error(`Request is already ${snap.data().status}`);
      tx.update(reqRef, {
        status: 'Rejected',
        adminDecision: 'Rejected',
        adminUid: adminUser.uid,
        rejectionReason: reason,
        decisionTimestamp: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });
    res.json({ success: true });
  } catch (error) {
    res.status(error.status || 400).json({ error: error.message });
  }
});

app.post('/amenities/releaseParkingSlot', async (req, res) => {
  try {
    const adminUser = await verifyPrimaryAdmin(req);
    const slotNumber = String(req.body?.slotNumber || '').trim().toUpperCase();
    if (!slotNumber) {
      res.status(400).json({ error: 'slotNumber is required' });
      return;
    }

    const slotRef = db.collection('parkingSlots').doc(slotNumber);
    await db.runTransaction(async (tx) => {
      const slotSnap = await tx.get(slotRef);
      if (!slotSnap.exists) throw new Error('Parking slot not found');
      const slotData = slotSnap.data();
      if (slotData.allocationId) {
        tx.update(db.collection('parkingAllocations').doc(slotData.allocationId), {
          status: 'released',
          releasedAt: admin.firestore.FieldValue.serverTimestamp(),
          releasedByUid: adminUser.uid,
        });
      }
      tx.update(slotRef, {
        status: 'available',
        assignedToUid: null,
        assignedToName: null,
        tower: null,
        flatNumber: null,
        allocationId: null,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });
    res.json({ success: true });
  } catch (error) {
    res.status(error.status || 400).json({ error: error.message });
  }
});

app.get('/admin/gatekeepers', async (req, res) => {
  try {
    await verifyPrimaryAdmin(req);
    const snap = await db.collection('users').where('userType', '==', 'gatekeeper').get();
    const list = [];
    snap.forEach((d) => list.push({ uid: d.id, ...d.data() }));
    res.json({ gatekeepers: list });
  } catch (error) {
    res.status(error.status || 400).json({ error: error.message });
  }
});

app.post('/admin/createGatekeeper', async (req, res) => {
  try {
    const adminUser = await verifyPrimaryAdmin(req);
    const { name, email, password, phone } = req.body || {};
    if (!name || !email || !password) {
      res.status(400).json({ error: 'name, email, and password are required' });
      return;
    }

    const userRecord = await admin.auth().createUser({
      email: String(email).trim(),
      password: String(password),
      displayName: String(name).trim(),
    });

    await db.collection('users').doc(userRecord.uid).set({
      name: String(name).trim(),
      email: String(email).trim(),
      phone: String(phone || '').trim(),
      userType: 'gatekeeper',
      isActive: true,
      createdBy: adminUser.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    res.json({ success: true, uid: userRecord.uid });
  } catch (error) {
    res.status(error.status || 400).json({ error: error.message });
  }
});

app.post('/admin/toggleGatekeeperStatus', async (req, res) => {
  try {
    await verifyPrimaryAdmin(req);
    const { uid, isActive } = req.body || {};
    if (!uid || typeof isActive !== 'boolean') {
      res.status(400).json({ error: 'uid and boolean isActive are required' });
      return;
    }

    const userRef = db.collection('users').doc(uid);
    const snap = await userRef.get();
    if (!snap.exists || snap.data().userType !== 'gatekeeper') {
      res.status(404).json({ error: 'Gatekeeper account not found' });
      return;
    }

    await admin.auth().updateUser(uid, { disabled: !isActive });
    await userRef.update({
      isActive,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    res.json({ success: true });
  } catch (error) {
    res.status(error.status || 400).json({ error: error.message });
  }
});

async function ensureFlatRecord(tx, { tower, flatNumber, memberId, residentUid, ownerName, phones }) {
  const flatId = buildFlatKey(tower, flatNumber);
  if (!flatId) return null;

  const flatRef = db.collection('flats').doc(flatId);
  const flatSnap = await tx.get(flatRef);
  const existing = flatSnap.exists ? flatSnap.data() : {};

  const memberIds = Array.from(new Set([...(existing.memberIds || []), ...(memberId ? [memberId] : [])]));
  const residentUids = Array.from(new Set([...(existing.residentUids || []), ...(residentUid ? [residentUid] : [])]));
  const contactPhones = Array.from(
    new Set([...(existing.contactPhones || []), ...(phones || []).filter(Boolean)])
  ).slice(0, 2);

  tx.set(
    flatRef,
    {
      id: flatId,
      flatKey: flatId,
      tower: String(tower).trim(),
      flatNumber: String(flatNumber).trim(),
      occupancyStatus: memberIds.length > 0 || residentUids.length > 0 ? 'occupied' : 'vacant',
      memberIds,
      residentUids,
      ownerName: existing.ownerName || ownerName || '',
      contactPhones,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  const contactRef = db.collection('residentContacts').doc(flatId);
  tx.set(
    contactRef,
    {
      flatKey: flatId,
      tower: String(tower).trim(),
      flatNumber: String(flatNumber).trim(),
      residentName: existing.ownerName || ownerName || '',
      contactPhones,
      residentAccountIds: residentUids,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  return flatId;
}

app.post('/admin/linkMemberAccount', async (req, res) => {
  try {
    await verifyPrimaryAdmin(req);
    const { memberId, email: overrideEmail } = req.body || {};
    if (!memberId) {
      res.status(400).json({ error: 'memberId is required' });
      return;
    }

    const memberRef = db.collection('members').doc(memberId);
    const memberSnap = await memberRef.get();
    if (!memberSnap.exists) {
      res.status(404).json({ error: 'Member record not found' });
      return;
    }

    const memberData = memberSnap.data();
    const lookupEmail = String(overrideEmail || memberData.email || '').trim().toLowerCase();
    if (!lookupEmail) {
      res.status(400).json({ error: 'Member email is required to link account' });
      return;
    }

    let authUser;
    try {
      authUser = await admin.auth().getUserByEmail(lookupEmail);
    } catch (err) {
      if (err.code === 'auth/user-not-found') {
        await memberRef.update({
          linkStatus: 'pending',
          residentUid: null,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        res.json({ linked: false, linkStatus: 'pending' });
        return;
      }
      throw err;
    }

    const uid = authUser.uid;
    const flatId = buildFlatKey(memberData.tower, memberData.flatNumber);

    await db.runTransaction(async (tx) => {
      const userRef = db.collection('users').doc(uid);
      const userSnap = await tx.get(userRef);
      const existingUser = userSnap.exists ? userSnap.data() : null;

      await ensureFlatRecord(tx, {
        tower: memberData.tower,
        flatNumber: memberData.flatNumber,
        memberId,
        residentUid: uid,
        ownerName: memberData.name,
        phones: [memberData.phone, memberData.secondaryPhone],
      });

      tx.update(memberRef, {
        residentUid: uid,
        flatId,
        flatKey: flatId,
        linkStatus: 'linked',
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      if (existingUser) {
        tx.update(userRef, {
          tower: memberData.tower,
          flatNumber: memberData.flatNumber,
          flatKey: flatId,
          flatId,
          memberId,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      } else {
        tx.set(userRef, {
          name: memberData.name || authUser.displayName || 'Resident',
          email: authUser.email || lookupEmail,
          phone: memberData.phone || '',
          userType: 'secondary',
          tower: memberData.tower,
          flatNumber: memberData.flatNumber,
          flatKey: flatId,
          flatId,
          memberId,
          isActive: true,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    });

    res.json({ linked: true, linkStatus: 'linked', uid, flatId });
  } catch (error) {
    res.status(error.status || 400).json({ error: error.message });
  }
});

app.post('/admin/unlinkMemberAccount', async (req, res) => {
  try {
    const adminUser = await verifyPrimaryAdmin(req);
    const { memberId, deactivateMember = false } = req.body || {};
    if (!memberId) {
      res.status(400).json({ error: 'memberId is required' });
      return;
    }

    const memberRef = db.collection('members').doc(memberId);
    await db.runTransaction(async (tx) => {
      const mSnap = await tx.get(memberRef);
      if (!mSnap.exists) throw new Error('Member not found');
      const mData = mSnap.data();
      const flatId = mData.flatId || buildFlatKey(mData.tower, mData.flatNumber);

      if (flatId) {
        const flatRef = db.collection('flats').doc(flatId);
        const fSnap = await tx.get(flatRef);
        if (fSnap.exists) {
          const fData = fSnap.data();
          const nextResidents = (fData.residentUids || []).filter((id) => id !== mData.residentUid);
          const nextMembers = deactivateMember
            ? (fData.memberIds || []).filter((id) => id !== memberId)
            : fData.memberIds || [];

          tx.update(flatRef, {
            residentUids: nextResidents,
            memberIds: nextMembers,
            occupancyStatus: nextMembers.length > 0 || nextResidents.length > 0 ? 'occupied' : 'vacant',
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          });

          tx.set(
            db.collection('residentContacts').doc(flatId),
            {
              residentAccountIds: nextResidents,
              updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
        }
      }

      if (mData.residentUid) {
        const uRef = db.collection('users').doc(mData.residentUid);
        const uSnap = await tx.get(uRef);
        if (uSnap.exists && uSnap.data().memberId === memberId) {
          tx.update(uRef, {
            tower: '',
            flatNumber: '',
            flatKey: '',
            flatId: '',
            memberId: '',
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          });
        }
      }

      tx.update(memberRef, {
        residentUid: null,
        linkStatus: 'unlinked',
        ...(deactivateMember ? { status: 'inactive' } : {}),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      const histRef = db.collection('membersHistory').doc();
      tx.set(histRef, {
        memberId,
        action: deactivateMember ? 'move_out_deactivated' : 'account_unlinked',
        previousData: mData,
        newData: {
          linkStatus: 'unlinked',
          status: deactivateMember ? 'inactive' : mData.status,
        },
        editedBy: adminUser.uid,
        editedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    res.json({ success: true });
  } catch (error) {
    res.status(error.status || 400).json({ error: error.message });
  }
});

app.post('/resident/autoLinkAccount', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Authorization Bearer token' });
      return;
    }

    const decoded = await admin.auth().verifyIdToken(authHeader.slice(7).trim());
    const uid = decoded.uid;
    const email = String(decoded.email || '').trim();
    if (!email) {
      res.status(400).json({ error: 'Verified email is required on Firebase account' });
      return;
    }

    const userRef = db.collection('users').doc(uid);
    const userSnap = await userRef.get();
    if (userSnap.exists) {
      const u = userSnap.data();
      if (u.userType !== 'secondary') {
        res.json({ linked: false, reason: 'not_resident' });
        return;
      }
      if (u.tower && u.flatNumber) {
        res.json({ linked: true, profile: { uid, ...u } });
        return;
      }
    }

    // Match unlinked active member records by verified email
    const membersSnap = await db
      .collection('members')
      .where('status', '==', 'active')
      .get();

    const matches = [];
    membersSnap.forEach((docSnap) => {
      const d = docSnap.data();
      if (
        String(d.email || '').trim().toLowerCase() === email.toLowerCase() &&
        (!d.residentUid || d.residentUid === uid)
      ) {
        matches.push({ id: docSnap.id, ...d });
      }
    });

    if (matches.length === 0) {
      res.json({
        linked: false,
        reason: 'no_matching_member',
        message: 'No pending member record matches your email. Please contact Admin.',
      });
      return;
    }

    if (matches.length > 1) {
      res.json({
        linked: false,
        reason: 'multiple_matches',
        message: 'Multiple member records match your email. Please contact Admin to resolve the conflict.',
      });
      return;
    }

    const matched = matches[0];
    const flatId = buildFlatKey(matched.tower, matched.flatNumber);

    await db.runTransaction(async (tx) => {
      const mRef = db.collection('members').doc(matched.id);
      const mSnap = await tx.get(mRef);
      if (!mSnap.exists) throw new Error('Member record no longer exists');
      const mLatest = mSnap.data();
      if (mLatest.residentUid && mLatest.residentUid !== uid) {
        throw new Error('This member record is already linked to another account');
      }

      await ensureFlatRecord(tx, {
        tower: mLatest.tower,
        flatNumber: mLatest.flatNumber,
        memberId: matched.id,
        residentUid: uid,
        ownerName: mLatest.name,
        phones: [mLatest.phone, mLatest.secondaryPhone],
      });

      tx.update(mRef, {
        residentUid: uid,
        flatId,
        flatKey: flatId,
        linkStatus: 'linked',
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      if (userSnap.exists) {
        tx.update(userRef, {
          tower: mLatest.tower,
          flatNumber: mLatest.flatNumber,
          flatKey: flatId,
          flatId,
          memberId: matched.id,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      } else {
        tx.set(userRef, {
          name: mLatest.name || 'Resident',
          email,
          phone: mLatest.phone || '',
          userType: 'secondary',
          tower: mLatest.tower,
          flatNumber: mLatest.flatNumber,
          flatKey: flatId,
          flatId,
          memberId: matched.id,
          isActive: true,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    });

    const updatedUserSnap = await userRef.get();
    res.json({ linked: true, profile: { uid, ...updatedUserSnap.data() } });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Society Hub media backend listening on port ${PORT}`);
});
