# 🏢 Society Hub - Complete Society Management Application

<div align="center">

![Version](https://img.shields.io/badge/version-1.0.1-blue.svg)
![React Native](https://img.shields.io/badge/React%20Native-0.88.2-61DAFB?logo=react)
![Expo](https://img.shields.io/badge/Expo-~58.1.5-000020?logo=expo)
![Firebase](https://img.shields.io/badge/Firebase-11.10.0-FFCA28?logo=firebase)

**A comprehensive mobile application for managing residential societies, built with React Native, Expo SDK 58, Firebase, and a standalone Express + Cloudinary backend.**

</div>

---

## 🌟 Overview

**Society Hub** is a role-based residential society management application with three independent user roles — **Primary (Admin)**, **Secondary (Resident)**, and **Gatekeeper (Security Staff)** — featuring real-time Firestore synchronization, atomic approval & resource-allocation transactions, centralized resident-flat account mapping, and authenticated Cloudinary media uploads.

### Key Highlights

- 🔐 **Three-Role Authentication & RBAC** — `primary` (Admin), `secondary` (Resident), and `gatekeeper` (Security) enforced in Firebase Auth, `AppNavigator`, Firestore Security Rules, and the Express backend
- 🏠 **Centralized Flats & Automatic Resident Mapping** — Dedicated `flats` collection, multi-resident flat support, and automatic email-based linking of Firebase Auth UIDs to member & flat records
- 🚪 **Visitor Management & Resident Approval System** — Resident pre-registration, Gatekeeper walk-in & arrival verification, real-time flat-scoped approval requests (`ALLOW ENTRY` / `REJECT ENTRY`), and atomic check-in/check-out
- 🏊 **Amenities & Facilities Booking Management** — Swimming Pool, Gym Memberships, Extra Parking (`P-01`..`P-10` atomic slot assignment), Clubhouses/Halls, Sports Courts, and Guest Rooms
- 👥 **Member & Staff Management** — Full CRUD, history audit logs, attendance check-in/out, and Gatekeeper account management
- 📸 **Authenticated Cloudinary Media** — Signed uploads and short-lived signed delivery URLs via a Spark-plan-compatible Node.js Express backend (no Firebase Storage or Cloud Functions required)

---

## ✨ Features by Role

### 👑 Primary User (`primary` – Admin)
- **Members & Flats**: Add/edit/deactivate members, create flats (`flats`), link/unlink Firebase resident accounts, resolve conflicts, and manage move-outs while preserving `membersHistory`
- **Staff & Gatekeepers**: Manage society staff, track attendance, and create/activate/deactivate Gatekeeper accounts
- **Amenities & Bookings**: Initialize/add/edit/disable facilities, review resident requests, approve with atomic capacity/overlap checks, assign & release Extra Parking slots (`P-01`..`P-10`), and manage Gym memberships & Guest Rooms
- **Visitor Oversight**: Real-time visibility into all visitor statuses, gatekeeper registration/check-in/check-out logs, and resident approval decisions

### 🏡 Secondary User (`secondary` – Resident)
- **Automatic Profile & Flat Retrieval**: Automatically loads registered `tower`, `flatNumber`, and `flatKey` from `users/{uid}` (with automatic email-based linking on login)
- **Visitor Approval Requests**: Real-time flat-scoped inbox to pre-register visitors (without photo/ID required upfront) and **Allow** or **Reject** arriving visitors
- **Amenities & Bookings**: Browse active facilities, submit booking/membership/parking requests, track status & rejection reasons, view assigned parking/room details, and cancel pending requests
- **Members & Staff**: Read-only member directory and staff directory access

### 🛡️ Gatekeeper (`gatekeeper` – Security Staff)
- **Focused Security Interface**: Dedicated `GatekeeperDashboard` with access strictly limited to Visitor Management
- **Walk-In & Pre-Registered Arrival**: Register walk-in visitors or match arriving visitors to existing pre-registrations, capture visitor photo & masked ID details via `expo-image-picker` + Cloudinary, and request resident approval
- **Entry & Exit Control**: Check in **only** resident-approved visitors, check out currently inside visitors, and view history & logs

---

## 🛠 Tech Stack

- **Frontend**: React Native (`0.88.2`), Expo (`~58.1.5`), React (`19.3.0`), Expo Router (`~58.1.2`), React Native Reanimated (`4.7.1`), `expo-image-picker`, `@react-native-async-storage/async-storage`
- **Database & Auth**: Firebase JS SDK (`^11.10.0` — Authentication with AsyncStorage persistence & Cloud Firestore)
- **Backend (`backend/`)**: Node.js, Express (`^4.21.2`), Firebase Admin SDK (`^13.0.0`), Cloudinary SDK (`^2.5.1`) — deployable locally or on Render (compatible with Firebase Spark plan)

---

## 📥 Installation & Local Setup

### Prerequisites
- **Node.js** (v18+), **npm**, **Expo Go (SDK 58)**, **Firebase CLI**, **Firebase Project** (Spark plan supported), and **Cloudinary Account**

### Step 1: Clone Repository
```bash
git clone https://github.com/AnshikaMoudgil/society-management.git
cd society-management
```

### Step 2: Install Frontend & Backend Dependencies
```bash
npm install
cd backend
npm install
cd ..
```

### Step 3: Configure Firebase & Environment Variables
1. Copy `config/firebase.example.js` to `config/firebase.js` and fill in your Firebase Web App credentials.
2. Enable **Email/Password** in Firebase Authentication and create a Cloud Firestore database.
3. Deploy Firestore Security Rules and Composite Indexes:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
4. Create `.env` in the project root:
   ```env
   EXPO_PUBLIC_CLOUDINARY_BACKEND_URL=http://<YOUR_LOCAL_IP>:5000
   ```
5. Create `backend/.env` (see `backend/.env.example`) and place your Firebase Service Account JSON at `backend/serviceAccountKey.json` (both are gitignored):
   ```env
   PORT=5000
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_api_key
   CLOUDINARY_API_SECRET=your_api_secret
   FIREBASE_SERVICE_ACCOUNT_JSON=./serviceAccountKey.json
   ```

### Step 4: Run Backend & Frontend
```bash
# Terminal 1: Start Express backend
cd backend
npm start

# Terminal 2: Start Expo (SDK 58)
npx expo start -c
```

---

## 📁 Project Structure

```text
society-management/
├── app/                        # Expo Router entrypoints
├── assets/                     # Fonts & images
├── backend/                    # Standalone Express + Firebase Admin + Cloudinary server
│   ├── server.js               # Signed upload/media, gatekeeper & member-flat linking APIs
│   ├── seedGatekeeper.js       # Idempotent CLI script to seed a Gatekeeper account
│   └── package.json
├── components/
│   ├── amenities/              # FacilityFormModal, ParkingManagementModal, AmenityRequestModal, AdminRequestReviewModal
│   ├── members/                # Member CRUD, History, FlatsManagementModal
│   ├── staff/                  # Staff CRUD, Attendance, History, GatekeeperManagementModal
│   ├── visitors/               # AddVisitorModal, PreRegisterVisitorModal, VisitorDetailsModal, Logs, History
│   ├── tabs/
│   │   ├── primary/            # Admin tabs (Dashboard, Members, Amenities, Visitors, Staff)
│   │   ├── secondary/          # Resident tabs (Dashboard, Members, Amenities, Staff)
│   │   └── resident/           # VisitorRequestsTab (flat-scoped approvals & pre-registration)
│   ├── AppNavigator.jsx        # Role-based auth & navigation router
│   ├── AuthScreen.jsx          # 3-role login & auto-linking
│   ├── PrimaryDashboard.jsx    # Admin dashboard
│   ├── SecondaryDashboard.jsx  # Resident dashboard
│   └── GatekeeperDashboard.jsx # Security Gatekeeper dashboard
├── config/                     # Firebase configuration
├── services/                   # membersService, staffService, visitorsService, amenitiesService, storageService
├── firestore.rules             # Role-based Firestore security rules
├── firestore.indexes.json      # Composite Firestore indexes
└── package.json
```

---

## 🗄️ Firestore Collections

- `users` — User profiles keyed by Firebase Auth UID (`userType`: `primary` | `secondary` | `gatekeeper`, `tower`, `flatNumber`, `flatKey`, `isActive`)
- `flats` — Centralized flat records (`tower`, `flatNumber`, `occupancyStatus`, `memberIds`, `residentUids`)
- `residentContacts` — Flat-to-resident phone & UID mapping
- `members` & `membersHistory` — Resident directory and audit logs
- `staff`, `staff_attendance` & `staff_history` — Staff records, attendance, and history
- `visitors`, `visitorApprovals`, `visitorNotifications` & `visitorActivities` — Visitor lifecycle, approvals, in-app notifications, and logs
- `amenities`, `amenityRequests`, `amenityBookings`, `parkingSlots`, `parkingAllocations` & `gymMemberships` — Facilities, requests, and allocations

---

## 🔐 Security & Verification

- **Firestore Rules (`firestore.rules`)**: Enforce role-based access, prevent cross-flat reads/approvals, block Gatekeepers from approving visitors or accessing Admin/Amenity/Staff collections, and block Residents from modifying their own `userType`, `tower`, `flatNumber`, or `flatId`.
- **Backend Verification (`backend/server.js`)**: Verifies Firebase ID tokens on every privileged endpoint and keeps `CLOUDINARY_API_SECRET` and Firebase Admin credentials strictly server-side.
- **Static Checks**: Run `npm run lint` and `npx tsc --noEmit` to verify code health.
