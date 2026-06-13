# MAKTOOM JMS Journey Management System

## Getting Started

1. Create a Firebase project at https://console.firebase.google.com
2. Enable Authentication, Firestore, Storage, and Cloud Functions
3. Copy `.env.example` to `.env` and fill in your Firebase config
4. Install dependencies:

```bash
npm install
```

5. Start development server:

```bash
npm run dev
```

## Firebase Setup

1. Create Firebase project
2. Enable Email/Password authentication in Firebase Console
3. Create Firestore database
4. Create Storage bucket
5. Deploy Firestore rules:

```bash
firebase deploy --only firestore:rules
```

6. Deploy Cloud Functions:

```bash
cd functions && npm install && npm run deploy
```

7. Deploy hosting:

```bash
npm run build && firebase deploy --only hosting
```

## Full Deployment

```bash
npm run deploy
```

## Default Admin User

The Cloud Functions seed script creates a default System Administrator account on first run:

- Email: admin@maktoum.com
- Password: Admin123!

## Architecture

- Frontend: React + Vite + TypeScript + Tailwind CSS
- Backend: Firebase (Auth, Firestore, Functions, Storage, Messaging)
- PWA: vite-plugin-pwa (offline support, install to home screen)
- State: React Context (Auth)
- Routing: React Router v6

## Collections

- users
- vehicles
- journeys
- passengers
- checklists
- alerts
- notifications
- audit_logs
- journey_rules
- news_updates

## Roles

- driver: Create and manage own journeys
- journey_manager: Approve/reject journeys, manage vehicles
- admin: Manage users and vehicles, view all journeys
- system_admin: Full system access including settings and audit logs
