/**
 * Firebase Cloud Functions blueprint for AmdavadGo (project: amdavadgo-6355a).
 *
 * Deploy with:
 *   npm install --prefix functions firebase-functions firebase-admin
 *   firebase deploy --only functions,firestore:rules,storage,database
 *
 * Configure FCM/SMS provider keys strictly in Cloud Functions secrets (never frontend):
 *   firebase functions:secrets:set TWILIO_AUTH_TOKEN
 */
import * as admin from 'firebase-admin';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';

admin.initializeApp();
const db = admin.firestore();

/** Triggered when an authenticated rider creates an Emergency SOS alert. */
export const processEmergencyAlert = onDocumentCreated('emergencyAlerts/{alertId}', async (event) => {
  const data = event.data?.data();
  if (!data || !data.uid) return;

  const contactsSnap = await db
    .collection('emergencyContacts')
    .where('uid', '==', String(data.uid))
    .get();

  const fcmTokens: string[] = [];
  for (const docSnap of contactsSnap.docs) {
    const contact = docSnap.data();
    if (typeof contact.fcmToken === 'string' && contact.fcmToken.length > 0) {
      fcmTokens.push(contact.fcmToken);
    }
  }

  let notified = 0;
  if (fcmTokens.length > 0) {
    const response = await admin.messaging().sendEachForMulticast({
      tokens: fcmTokens,
      notification: {
        title: `SOS Alert from ${data.passengerName || 'AmdavadGo Passenger'}`,
        body: `${data.message || 'Needs immediate help'} ${data.mapsLink || ''}`.trim(),
      },
      data: {
        alertId: event.params.alertId,
        mapsLink: String(data.mapsLink || ''),
      },
    });
    notified = response.successCount;
  }

  await event.data?.ref.update({
    deliveryStatus: notified > 0 ? 'confirmed_fcm' : 'confirmed_firestore',
    fcmNotifiedCount: notified,
    processedAt: admin.firestore.FieldValue.serverTimestamp(),
  });
});

/** Triggered when a verified journey record is created; atomically updates Green Wallet & Leaderboard. */
export const awardVerifiedJourneyReward = onDocumentCreated('journeyRecords/{journeyId}', async (event) => {
  const data = event.data?.data();
  if (!data || !data.uid || !data.ticketCode) return;

  const uid = String(data.uid);
  const ticketRef = db.collection('claimedTickets').doc(String(data.ticketCode).toUpperCase());
  const walletRef = db.collection('greenRewards').doc(uid);
  const month = String(data.journeyDate || '').slice(0, 7) || new Date().toISOString().slice(0, 7);
  const boardRef = db.collection('monthlyLeaderboard').doc(`${month}_${uid}`);

  await db.runTransaction(async (tx) => {
    const existing = await tx.get(ticketRef);
    if (existing.exists) return; // Prevent duplicate reward claims

    const points = Math.max(0, Math.min(300, Number(data.pointsEarned) || 20));
    const savedKg = Math.max(0, Math.min(20, Number(data.carbonSavedKg) || 0));

    tx.set(ticketRef, { uid, journeyId: event.params.journeyId, claimedAt: admin.firestore.FieldValue.serverTimestamp() });
    tx.set(
      walletRef,
      {
        uid,
        totalPoints: admin.firestore.FieldValue.increment(points),
        totalJourneys: admin.firestore.FieldValue.increment(1),
        totalCarbonSavedKg: admin.firestore.FieldValue.increment(savedKg),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    tx.set(
      boardRef,
      {
        uid,
        username: String(data.userName || 'Rider').slice(0, 50),
        month,
        totalJourneys: admin.firestore.FieldValue.increment(1),
        greenPoints: admin.firestore.FieldValue.increment(points),
        carbonSavedKg: admin.firestore.FieldValue.increment(savedKg),
      },
      { merge: true },
    );
  });
});
