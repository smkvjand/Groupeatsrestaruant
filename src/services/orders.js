// Order read/write logic for the restaurant dashboard.
// Order documents are the authoritative source for counts. Manual
// adjustments are stored separately and never fabricate fake orders.
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  doc,
  updateDoc,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase/firebase.js';
import { RESTAURANT_ID } from './restaurant.js';

const ordersCollection = () => collection(db, 'restaurants', RESTAURANT_ID, 'orders');
const adjustmentsCollection = () => collection(db, 'restaurants', RESTAURANT_ID, 'adjustments');

export const HOSTELS = ['Aryabhatta Hostel', 'BH-1', 'BH-2', 'BH-3', 'Other'];

export const STATUS_FLOW = ['Pending', 'Accepted', 'Preparing', 'Ready', 'Delivered'];

export function subscribeToOrders(onData, onError) {
  const q = query(ordersCollection(), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => {
      console.error('subscribeToOrders error:', err);
      onError?.(err);
    }
  );
}

export async function updateOrderStatus(orderId, status) {
  await updateDoc(doc(db, 'restaurants', RESTAURANT_ID, 'orders', orderId), {
    status,
    updatedAt: serverTimestamp()
  });
}

export async function cancelOrder(orderId) {
  return updateOrderStatus(orderId, 'Cancelled');
}

export function nextStatus(current) {
  const idx = STATUS_FLOW.indexOf(current);
  if (idx === -1 || idx === STATUS_FLOW.length - 1) return null;
  return STATUS_FLOW[idx + 1];
}

export function countValidOrders(orders) {
  return orders.filter((o) => o.status !== 'Cancelled').length;
}

export function ordersByHostel(orders) {
  const counts = Object.fromEntries(HOSTELS.map((h) => [h, 0]));
  for (const o of orders) {
    if (o.status === 'Cancelled') continue;
    if (counts[o.hostel] === undefined) counts.Other += 1;
    else counts[o.hostel] += 1;
  }
  return counts;
}

/**
 * Record a manual adjustment note. This does NOT change the actual order
 * count — it's a transparency log staff can use to explain any discrepancy
 * (e.g. a phone order taken outside the app). It never fabricates a fake
 * student order document.
 */
export async function recordManualAdjustment({ delta, reason, staffEmail }) {
  await addDoc(adjustmentsCollection(), {
    delta,
    reason,
    staffEmail,
    createdAt: serverTimestamp()
  });
}

export function subscribeToAdjustments(onData, onError) {
  const q = query(adjustmentsCollection(), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => {
      console.error('subscribeToAdjustments error:', err);
      onError?.(err);
    }
  );
}
