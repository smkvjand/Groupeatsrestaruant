// Restaurant settings read/write for the restaurant dashboard.
// Only authenticated staff can write (enforced by firestore.rules too).
import { doc, onSnapshot, updateDoc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/firebase.js';

export const RESTAURANT_ID = 'udipi-kitchen';

function ref() {
  return doc(db, 'restaurants', RESTAURANT_ID);
}

export function subscribeToRestaurant(onData, onError) {
  return onSnapshot(
    ref(),
    (snap) => onData(snap.exists() ? { id: snap.id, ...snap.data() } : null),
    (err) => {
      console.error('subscribeToRestaurant error:', err);
      onError?.(err);
    }
  );
}

/** Create the restaurant doc if it doesn't exist yet (first-time setup). */
export async function ensureRestaurantDoc() {
  const snap = await getDoc(ref());
  if (!snap.exists()) {
    await setDoc(ref(), {
      name: 'Udupi Kitchen',
      targetOrders: 10,
      active: true,
      deliveryUnlocked: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }
}

export async function updateDeliveryUnlocked(unlocked) {
  await updateDoc(ref(), { deliveryUnlocked: unlocked, updatedAt: serverTimestamp() });
}

export async function updateTargetOrders(target) {
  await updateDoc(ref(), { targetOrders: target, updatedAt: serverTimestamp() });
}
