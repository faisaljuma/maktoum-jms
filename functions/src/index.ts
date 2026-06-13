import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

admin.initializeApp();

const db = admin.firestore();

// ============================================================
// Journey Auto-Approval
// ============================================================
export const autoApproveJourney = functions.firestore
  .document('journeys/{journeyId}')
  .onCreate(async (snap, context) => {
    const journey = snap.data();
    const now = admin.firestore.Timestamp.now();
    const departure = journey.plannedDeparture;
    const diffMs = departure.toMillis() - now.toMillis();
    const diffMinutes = diffMs / (1000 * 60);

    // Get auto-approval threshold from rules
    const rulesSnap = await db.collection('journey_rules')
      .where('key', '==', 'auto_approval_threshold')
      .get();
    let threshold = 90; // default 90 minutes
    if (!rulesSnap.empty) {
      threshold = Number(rulesSnap.docs[0].data().value);
    }

    if (diffMinutes >= threshold) {
      await snap.ref.update({
        status: 'auto_approved',
        updatedAt: now
      });

      // Create notification for driver
      await db.collection('notifications').add({
        userId: journey.driverId,
        type: 'journey_auto_approved',
        title: 'Journey Auto-Approved',
        body: `Journey ${journey.journeyNumber} has been automatically approved.`,
        relatedJourneyId: context.params.journeyId,
        isRead: false,
        createdAt: now
      });

      // Audit log
      await db.collection('audit_logs').add({
        userId: 'system',
        userEmail: 'system@maktoum.com',
        userName: 'System',
        action: 'journey_auto_approved',
        resource: 'journeys',
        resourceId: context.params.journeyId,
        newValue: { status: 'auto_approved' },
        createdAt: now
      });
    } else {
      // Notify journey manager
      const managerId = journey.managerId;
      if (managerId) {
        await db.collection('notifications').add({
          userId: managerId,
          type: 'journey_submitted',
          title: 'New Journey Pending Approval',
          body: `Journey ${journey.journeyNumber} from ${journey.fromLocation} to ${journey.toLocation} requires your approval.`,
          relatedJourneyId: context.params.journeyId,
          isRead: false,
          createdAt: now
        });
      }

      // Create alert
      await db.collection('alerts').add({
        type: 'journey',
        priority: 'medium',
        title: 'Journey Pending Approval',
        description: `Journey ${journey.journeyNumber} from ${journey.fromLocation} to ${journey.toLocation} is pending approval.`,
        relatedJourneyId: context.params.journeyId,
        isRead: false,
        createdAt: now
      });
    }
    return true;
  });

// ============================================================
// Journey Start - Validate Departure Window
// ============================================================
export const validateDeparture = functions.firestore
  .document('journeys/{journeyId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();

    // Only trigger on status change to in_progress
    if (before.status !== 'in_progress' && after.status === 'in_progress') {
      const now = admin.firestore.Timestamp.now();
      const departure = after.plannedDeparture;
      const diffMs = now.toMillis() - departure.toMillis();
      const diffMinutes = diffMs / (1000 * 60);

      // Get departure window from rules
      const rulesSnap = await db.collection('journey_rules')
        .where('key', '==', 'departure_window')
        .get();
      let windowMinutes = 90;
      if (!rulesSnap.empty) {
        windowMinutes = Number(rulesSnap.docs[0].data().value);
      }

      if (diffMinutes > windowMinutes && !after.earlyDepartureApproved) {
        // Late departure - expire journey
        await change.after.ref.update({
          status: 'expired',
          updatedAt: now
        });

        // Create critical alert
        await db.collection('alerts').add({
          type: 'journey',
          priority: 'high',
          title: 'Journey Expired - Late Departure',
          description: `Journey ${after.journeyNumber} has expired due to late departure.`,
          relatedJourneyId: context.params.journeyId,
          isRead: false,
          createdAt: now
        });

        // Notify driver
        await db.collection('notifications').add({
          userId: after.driverId,
          type: 'journey_expired',
          title: 'Journey Expired',
          body: `Journey ${after.journeyNumber} has expired. Please revalidate or create a new journey.`,
          relatedJourneyId: context.params.journeyId,
          isRead: false,
          createdAt: now
        });
      }
    }

    // Check for arrival overdue
    if (after.status === 'in_progress') {
      const expectedArrival = after.expectedArrival;
      const now = admin.firestore.Timestamp.now();

      // Get overdue threshold
      const rulesSnap = await db.collection('journey_rules')
        .where('key', '==', 'arrival_overdue_threshold')
        .get();
      let overdueMinutes = 60;
      if (!rulesSnap.empty) {
        overdueMinutes = Number(rulesSnap.docs[0].data().value);
      }

      const overdueMs = overdueMinutes * 60 * 1000;
      if (now.toMillis() > expectedArrival.toMillis() + overdueMs) {
        // Mark as arrival overdue
        await change.after.ref.update({
          status: 'expired',
          updatedAt: now
        });

        // Create critical alert
        await db.collection('alerts').add({
          type: 'journey',
          priority: 'critical',
          title: 'Arrival Overdue',
          description: `Journey ${after.journeyNumber} arrival is overdue. Driver: ${after.driverId}`,
          relatedJourneyId: context.params.journeyId,
          isRead: false,
          createdAt: now
        });

        // Notify driver
        await db.collection('notifications').add({
          userId: after.driverId,
          type: 'arrival_overdue',
          title: 'Arrival Overdue',
          body: `Your journey ${after.journeyNumber} arrival is overdue. Please mark arrival immediately.`,
          relatedJourneyId: context.params.journeyId,
          isRead: false,
          createdAt: now
        });

        // Notify manager
        if (after.managerId) {
          await db.collection('notifications').add({
            userId: after.managerId,
            type: 'arrival_overdue',
            title: 'Journey Arrival Overdue',
            body: `Journey ${after.journeyNumber} arrival is overdue. Immediate attention required.`,
            relatedJourneyId: context.params.journeyId,
            isRead: false,
            createdAt: now
          });
        }
      }
    }

    return true;
  });

// ============================================================
// Vehicle Compliance Check
// ============================================================
export const checkVehicleCompliance = functions.firestore
  .document('vehicles/{vehicleId}')
  .onWrite(async (change, context) => {
    const vehicle = change.after.exists ? change.after.data() : null;
    if (!vehicle) return true;

    const now = admin.firestore.Timestamp.now();
    const alerts: Array<{ type: string; priority: string; title: string; description: string }> = [];

    if (vehicle.registrationExpiry && vehicle.registrationExpiry.toMillis() < now.toMillis()) {
      alerts.push({
        type: 'vehicle',
        priority: 'critical',
        title: 'Registration Expired',
        description: `Vehicle ${vehicle.plateNumber} registration has expired.`
      });
    }

    if (vehicle.insuranceExpiry && vehicle.insuranceExpiry.toMillis() < now.toMillis()) {
      alerts.push({
        type: 'vehicle',
        priority: 'critical',
        title: 'Insurance Expired',
        description: `Vehicle ${vehicle.plateNumber} insurance has expired.`
      });
    }

    if (vehicle.rasExpiry && vehicle.rasExpiry.toMillis() < now.toMillis()) {
      alerts.push({
        type: 'vehicle',
        priority: 'high',
        title: 'RAS Sticker Expired',
        description: `Vehicle ${vehicle.plateNumber} RAS sticker has expired.`
      });
    }

    for (const alert of alerts) {
      await db.collection('alerts').add({
        ...alert,
        relatedVehicleId: context.params.vehicleId,
        isRead: false,
        createdAt: now
      });
    }

    return true;
  });

// ============================================================
// Scheduled - Check for Overdue Arrivals Every 5 Minutes
// ============================================================
export const checkOverdueArrivals = functions.pubsub
  .schedule('every 5 minutes')
  .onRun(async (context) => {
    const now = admin.firestore.Timestamp.now();
    const journeys = await db.collection('journeys')
      .where('status', '==', 'in_progress')
      .get();

    const rulesSnap = await db.collection('journey_rules')
      .where('key', '==', 'arrival_overdue_threshold')
      .get();
    let overdueMinutes = 60;
    if (!rulesSnap.empty) {
      overdueMinutes = Number(rulesSnap.docs[0].data().value);
    }
    const overdueMs = overdueMinutes * 60 * 1000;

    const batch = db.batch();
    const notifications: Array<{ userId: string; type: string; title: string; body: string; journeyId: string }> = [];

    journeys.docs.forEach((doc) => {
      const journey = doc.data();
      const expectedArrival = journey.expectedArrival;
      if (expectedArrival && now.toMillis() > expectedArrival.toMillis() + overdueMs) {
        batch.update(doc.ref, {
          status: 'expired',
          updatedAt: now
        });

        notifications.push({
          userId: journey.driverId,
          type: 'arrival_overdue',
          title: 'Arrival Overdue',
          body: `Journey ${journey.journeyNumber} arrival is overdue. Please mark arrival immediately.`,
          journeyId: doc.id
        });

        if (journey.managerId) {
          notifications.push({
            userId: journey.managerId,
            type: 'arrival_overdue',
            title: 'Journey Arrival Overdue',
            body: `Journey ${journey.journeyNumber} arrival is overdue.`,
            journeyId: doc.id
          });
        }
      }
    });

    await batch.commit();

    for (const n of notifications) {
      await db.collection('notifications').add({
        userId: n.userId,
        type: n.type,
        title: n.title,
        body: n.body,
        relatedJourneyId: n.journeyId,
        isRead: false,
        createdAt: now
      });
    }

    return true;
  });

// ============================================================
// Create User (admin only - callable function)
// ============================================================
export const createUserAccount = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const callerDoc = await db.collection('users').doc(context.auth.uid).get();
  const caller = callerDoc.data();
  if (!caller || (caller.role !== 'admin' && caller.role !== 'system_admin')) {
    throw new functions.https.HttpsError('permission-denied', 'Only admins can create users');
  }

  const { email, password, displayName, employeeId, phone, role } = data;

  try {
    const userRecord = await admin.auth().createUser({
      email,
      password,
      displayName,
      phoneNumber: phone,
      disabled: false
    });

    await db.collection('users').doc(userRecord.uid).set({
      uid: userRecord.uid,
      employeeId: employeeId || '',
      fullName: displayName || '',
      email: email,
      phone: phone || '',
      role: role || 'driver',
      status: 'active',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    return { uid: userRecord.uid, success: true };
  } catch (error: any) {
    throw new functions.https.HttpsError('internal', error.message);
  }
});

// ============================================================
// Seed Default Data (callable function)
// ============================================================
export const seedDefaultData = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Not authenticated');
  }

  const callerDoc = await db.collection('users').doc(context.auth.uid).get();
  const caller = callerDoc.data();
  if (!caller || caller.role !== 'system_admin') {
    throw new functions.https.HttpsError('permission-denied', 'Only system admins can seed data');
  }

  const now = admin.firestore.Timestamp.now();

  // Seed journey rules
  const defaultRules = [
    { key: 'auto_approval_threshold', value: 90, description: 'Minutes before departure for auto approval' },
    { key: 'departure_window', value: 90, description: 'Departure window in minutes before/after planned time' },
    { key: 'arrival_overdue_threshold', value: 60, description: 'Minutes after expected arrival before alert' },
    { key: 'max_speed', value: 100, description: 'Maximum allowed speed in KM/H' },
    { key: 'risk_threshold_green', value: 90, description: 'Percentage of max speed for green risk level' },
    { key: 'risk_threshold_yellow', value: 100, description: 'Percentage of max speed for yellow risk level' },
    { key: 'night_journey_restriction', value: false, description: 'Restrict journeys during night hours' },
  ];

  for (const rule of defaultRules) {
    const existing = await db.collection('journey_rules')
      .where('key', '==', rule.key)
      .get();
    if (existing.empty) {
      await db.collection('journey_rules').add({
        ...rule,
        updatedBy: context.auth.uid,
        updatedAt: now
      });
    }
  }

  // Seed sample vehicles
  const sampleVehicles = [
    { plateNumber: 'MAK-1001', type: 'SUV', make: 'Toyota', model: 'Land Cruiser', vin: 'JTEBU29JXXX000001', department: 'Operations', assignedLocation: 'Nimr', maxSpeed: 120, registrationExpiry: admin.firestore.Timestamp.fromDate(new Date('2026-12-31')), insuranceExpiry: admin.firestore.Timestamp.fromDate(new Date('2026-12-31')), rasExpiry: admin.firestore.Timestamp.fromDate(new Date('2026-12-31')), serviceDueKm: 50000, status: 'active' },
    { plateNumber: 'MAK-1002', type: 'Pickup', make: 'Nissan', model: 'Navara', vin: 'JN8ED5AXXX000002', department: 'Operations', assignedLocation: 'Marmul', maxSpeed: 100, registrationExpiry: admin.firestore.Timestamp.fromDate(new Date('2026-11-30')), insuranceExpiry: admin.firestore.Timestamp.fromDate(new Date('2026-11-30')), rasExpiry: admin.firestore.Timestamp.fromDate(new Date('2026-11-30')), serviceDueKm: 40000, status: 'active' },
    { plateNumber: 'MAK-1003', type: 'Bus', make: 'Toyota', model: 'Coaster', vin: 'JTGFJ4AXXX000003', department: 'Transport', assignedLocation: 'Muscat', maxSpeed: 90, registrationExpiry: admin.firestore.Timestamp.fromDate(new Date('2026-10-15')), insuranceExpiry: admin.firestore.Timestamp.fromDate(new Date('2026-10-15')), rasExpiry: admin.firestore.Timestamp.fromDate(new Date('2026-10-15')), serviceDueKm: 60000, status: 'active' },
  ];

  for (const v of sampleVehicles) {
    const existing = await db.collection('vehicles')
      .where('plateNumber', '==', v.plateNumber)
      .get();
    if (existing.empty) {
      await db.collection('vehicles').add(v);
    }
  }

  return { success: true, message: 'Default data seeded successfully' };
});
