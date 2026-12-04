// UNRUN: written in a sandbox that could not download the Firebase emulator, so these tests have NOT been executed.
// Run locally:  cd firebase && npm i -D @firebase/rules-unit-testing firebase && npx firebase emulators:exec --only firestore "node tests/rules.test.mjs"
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { doc, getDoc, setDoc, updateDoc, addDoc, collection, getDocs, serverTimestamp } from 'firebase/firestore';

const env = await initializeTestEnvironment({ projectId: 'rules-test', firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') } });
await env.withSecurityRulesDisabled(async ctx => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'admins/adminUid'), { ok: true });
  await setDoc(doc(db, 'children/kidA'), { name: 'Test Kid A', points: 5, completedTasks: 0, active: true, code: 'STAR-AAAAA' });
  await setDoc(doc(db, 'children/kidB'), { name: 'Test Kid B', points: 0, completedTasks: 0, active: true, code: 'STAR-BBBBB' });
  await setDoc(doc(db, 'children/kidOff'), { name: 'Off', points: 0, completedTasks: 0, active: false, code: 'STAR-OOOOO' });
  await setDoc(doc(db, 'tasks/t1'), { title: 'T', points: 10, active: true });
  await setDoc(doc(db, 'completionRequests/r1'), { status: 'pending' });
});
const pw = { firebase: { sign_in_provider: 'password' } };
const anon = env.authenticatedContext('anon1', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const none = env.unauthenticatedContext().firestore();
const kidA = env.authenticatedContext('kidA', pw).firestore();
const kidOff = env.authenticatedContext('kidOff', pw).firestore();
const stranger = env.authenticatedContext('someoneElse', pw).firestore();   // password user who is neither admin nor child
const admin = env.authenticatedContext('adminUid', pw).firestore();
const goodReq = { studentId: 'kidA', studentName: 'Test Kid A', taskId: 't1', taskTitle: 'T', status: 'pending', createdAt: serverTimestamp() };
const tests = [
  ['unauthenticated cannot read children', () => assertFails(getDocs(collection(none, 'children')))],
  ['anonymous cannot read children', () => assertFails(getDocs(collection(anon, 'children')))],
  ['anonymous cannot read tasks', () => assertFails(getDocs(collection(anon, 'tasks')))],
  ['child can read own record', () => assertSucceeds(getDoc(doc(kidA, 'children/kidA')))],
  ['child cannot read another child', () => assertFails(getDoc(doc(kidA, 'children/kidB')))],
  ['child cannot list children', () => assertFails(getDocs(collection(kidA, 'children')))],
  ['child cannot change own points', () => assertFails(updateDoc(doc(kidA, 'children/kidA'), { points: 9999 }))],
  ['child cannot create child', () => assertFails(setDoc(doc(kidA, 'children/evil'), { name: 'x', points: 0, active: true }))],
  ['child can read tasks', () => assertSucceeds(getDocs(collection(kidA, 'tasks')))],
  ['child cannot write tasks', () => assertFails(setDoc(doc(kidA, 'tasks/t2'), { title: 'x', points: 999, active: true }))],
  ['child can create own pending request', () => assertSucceeds(addDoc(collection(kidA, 'completionRequests'), goodReq))],
  ['child cannot create request for another child', () => assertFails(addDoc(collection(kidA, 'completionRequests'), { ...goodReq, studentId: 'kidB' }))],
  ['child cannot spoof name', () => assertFails(addDoc(collection(kidA, 'completionRequests'), { ...goodReq, studentName: 'Someone Else' }))],
  ['child cannot create already-approved request', () => assertFails(addDoc(collection(kidA, 'completionRequests'), { ...goodReq, status: 'approved' }))],
  ['child cannot add extra fields to request', () => assertFails(addDoc(collection(kidA, 'completionRequests'), { ...goodReq, points: 999 }))],
  ['child cannot read requests', () => assertFails(getDocs(collection(kidA, 'completionRequests')))],
  ['child cannot approve a request', () => assertFails(updateDoc(doc(kidA, 'completionRequests/r1'), { status: 'approved' }))],
  ['child cannot read rewardLog', () => assertFails(getDocs(collection(kidA, 'rewardLog')))],
  ['deactivated child cannot read tasks', () => assertFails(getDocs(collection(kidOff, 'tasks')))],
  ['deactivated child cannot submit requests', () => assertFails(addDoc(collection(kidOff, 'completionRequests'), { ...goodReq, studentId: 'kidOff', studentName: 'Off' }))],
  ['non-admin password user cannot read children', () => assertFails(getDocs(collection(stranger, 'children')))],
  ['non-admin cannot write admins', () => assertFails(setDoc(doc(stranger, 'admins/someoneElse'), { ok: true }))],
  ['admin cannot create admins from the client', () => assertFails(setDoc(doc(admin, 'admins/other'), { ok: true }))],
  ['admin can read all children', () => assertSucceeds(getDocs(collection(admin, 'children')))],
  ['admin can create child', () => assertSucceeds(setDoc(doc(admin, 'children/new1'), { name: 'N', points: 0, completedTasks: 0, active: true, code: 'STAR-NNNNN' }))],
  ['admin can write tasks', () => assertSucceeds(setDoc(doc(admin, 'tasks/t9'), { title: 'x', points: 5, active: true }))],
  ['admin can review requests', () => assertSucceeds(updateDoc(doc(admin, 'completionRequests/r1'), { status: 'approved' }))],
  ['admin can write rewardLog', () => assertSucceeds(addDoc(collection(admin, 'rewardLog'), { points: 5 }))],
  ['nobody can edit rewardLog afterwards', async () => { const r = await addDoc(collection(admin, 'rewardLog'), { points: 1 }); return assertFails(updateDoc(r, { points: 9999 })); }],
];
let failed = 0;
for (const [name, fn] of tests) { try { await fn(); console.log('PASS', name); } catch (e) { failed++; console.log('FAIL', name, '-', e.message.split('\n')[0]); } }
await env.cleanup();
console.log(`\n${tests.length - failed}/${tests.length} passed`); process.exit(failed ? 1 : 0);
