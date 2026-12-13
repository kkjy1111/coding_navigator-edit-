// Data layer (Cloud Firestore).
//
// Collections
// - practice/{uid} : 01 문제풀기 — which problems the student has solved (teacher dashboard)
// - questions      : 오류 피드백 — one document per "힌트 받기"
// - analyses       : 학습 분석 — one document per "학습 분석 받기"
// - projectLogs    : 02 프로젝트 가이드 — one document per "코드 가이드라인 만들기" / "현재 상태 제출"
// - projects/{uid} : 02 프로젝트 가이드 — the student's latest plan + check status (teacher dashboard)
// - submissions    : 03 프로젝트 제출 — one document per "선생님께 제출" (plan, checked steps, cells of the notebook)
// - submissionFiles/{same id} : 03 프로젝트 제출 — the uploaded .ipynb file as it is (read only when needed)
// - users/{uid}    : 반·번호·이름 of a student (written at sign-up, the teacher can fix them)
// - dailyCounts/{uid}_{day} : how many times the student used each feature today (Korean time).
//   Saved in the same transaction as the record, so firestore.rules can enforce the daily limits.
// Every document stores uid, name, email and step (단계 이름).
// The student's in-progress plan form is also kept in localStorage so typing is never lost.
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { auth, db } from './firebaseConfig.js'
import { EMPTY_PLAN } from './plan-fields.js'

const STEP = { practice: '문제풀기', feedback: '오류 피드백', analysis: '학습 분석', project: '프로젝트 가이드', submit: '프로젝트 제출' }

/** The signed-in Google user (pages call requireLogin() before using the store). */
export function getCurrentStudent() {
  const user = auth?.currentUser
  if (!user) throw new Error('로그인이 필요합니다.')
  return {
    uid: user.uid,
    name: user.displayName || user.email?.split('@')[0] || '이름 없음',
    email: user.email ?? '',
  }
}

/** Common fields saved on every document. */
function owner() {
  const { uid, name, email } = getCurrentStudent()
  return { uid, name, email }
}

/** Firestore Timestamp (or ISO string) -> ISO string. */
function toIso(value, fallback) {
  if (value?.toDate) return value.toDate().toISOString()
  return value ?? fallback ?? new Date().toISOString()
}

function fromDoc(snapshot) {
  const data = snapshot.data()
  // Documents that hold a student's latest state (practice) have updatedAt instead of createdAt.
  return { id: snapshot.id, ...data, createdAt: toIso(data.createdAt ?? data.updatedAt, data.clientCreatedAt) }
}

async function listMine(name) {
  const { uid } = getCurrentStudent()
  // Filter by uid only (no orderBy), so no composite index is needed; sort here instead.
  const snapshot = await getDocs(query(collection(db, name), where('uid', '==', uid)))
  return snapshot.docs.map(fromDoc).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

async function addMine(name, data) {
  const clientCreatedAt = new Date().toISOString()
  const ref = await addDoc(collection(db, name), {
    ...owner(),
    ...data,
    createdAt: serverTimestamp(),
    clientCreatedAt,
  })
  return { id: ref.id, ...owner(), ...data, createdAt: clientCreatedAt }
}

/** Turn Firestore errors into a message students and teachers can act on. */
export function storeErrorMessage(error) {
  if (error instanceof LimitError) return error.message
  if (error?.code === 'permission-denied') {
    return 'Firestore 저장 권한이 없습니다. Firebase 콘솔에서 Firestore 보안 규칙(firestore.rules)을 확인하세요.'
  }
  if (error?.code === 'unavailable') return '네트워크 문제로 Firestore에 연결하지 못했습니다.'
  return `기록을 저장하지 못했습니다. (${error?.code ?? error?.message ?? '알 수 없는 오류'})`
}

// ---------- daily limits ----------

export const DAILY_LIMITS = { questions: 3, guides: 3 }

export class LimitError extends Error {}

/** Day number in Korean time (UTC+9). firestore.rules computes the same value. */
const kstDay = () => Math.floor((Date.now() + 9 * 60 * 60 * 1000) / 86_400_000)

function counterRef(day = kstDay()) {
  return doc(db, 'dailyCounts', `${getCurrentStudent().uid}_${day}`)
}

/** Today's usage: { questions, guides }. */
export async function getTodayCounts() {
  const snapshot = await getDoc(counterRef())
  const data = snapshot.exists() ? snapshot.data() : {}
  return { questions: data.questions ?? 0, guides: data.guides ?? 0 }
}

/**
 * Write records and increase today's counter in one transaction.
 * Throws LimitError when the daily limit is already reached.
 */
async function writeWithCounter(field, write) {
  const day = kstDay()
  const ref = counterRef(day)
  await runTransaction(db, async (tx) => {
    const snapshot = await tx.get(ref)
    const current = snapshot.exists() ? snapshot.data() : {}
    const counts = { questions: current.questions ?? 0, guides: current.guides ?? 0 }
    if (counts[field] >= DAILY_LIMITS[field]) {
      throw new LimitError(
        field === 'questions'
          ? `오늘 질문 ${DAILY_LIMITS.questions}번을 모두 사용했어요. 내일 다시 질문할 수 있어요.`
          : `오늘 가이드라인 만들기 ${DAILY_LIMITS.guides}번을 모두 사용했어요. 내일 다시 만들 수 있어요.`,
      )
    }
    write(tx)
    tx.set(ref, { uid: getCurrentStudent().uid, day, ...counts, [field]: counts[field] + 1 })
  })
}

/** A new record object with owner fields and timestamps. */
function newRecord(data) {
  return { ...owner(), ...data, createdAt: serverTimestamp(), clientCreatedAt: new Date().toISOString() }
}

// ---------- 01 문제풀기 (the student's progress, document ID = student UID) ----------

/** Ids of the problems this student has solved, e.g. ['output-1', 'loop-3'] (see practice.js). */
export async function getPracticeProgress() {
  const snapshot = await getDoc(doc(db, 'practice', getCurrentStudent().uid))
  return snapshot.exists() ? (snapshot.data().solved ?? []) : []
}

/** Saved whenever a problem is solved, so that the teacher can see the progress. */
export async function savePracticeProgress(solved) {
  await setDoc(doc(db, 'practice', getCurrentStudent().uid), {
    ...owner(),
    step: STEP.practice,
    solved,
    total: solved.length,
    updatedAt: serverTimestamp(),
  })
}

// ---------- 오류 피드백 ----------

/**
 * Saved when the student presses "힌트 받기".
 * @param {{ code, errorMessage, question, hint, concepts, provider, model, messages }} data
 */
export async function addQuestion(data) {
  const ref = doc(collection(db, 'questions'))
  const record = newRecord({ step: STEP.feedback, ...data })
  await writeWithCounter('questions', (tx) => tx.set(ref, record))
  return { id: ref.id, ...record, createdAt: record.clientCreatedAt }
}

/** Newest first. */
export function getQuestions() {
  return listMine('questions')
}

/** Number of questions the current student asked today (also enforced by firestore.rules). */
export async function countQuestionsToday() {
  return (await getTodayCounts()).questions
}

/** Number of "코드 가이드라인 만들기" presses today (also enforced by firestore.rules). */
export async function countGuidesToday() {
  return (await getTodayCounts()).guides
}

// ---------- 학습 분석 ----------

/**
 * Saved when the student presses "학습 분석 받기".
 * @param {{ result, questionCount, provider, model, messages }} data
 */
export function addAnalysis(data) {
  return addMine('analyses', { step: STEP.analysis, ...data })
}

export async function getLatestAnalysis() {
  return (await listMine('analyses'))[0] ?? null
}

// ---------- 02 프로젝트 가이드 (student working copy) ----------

const EMPTY_PROJECT = {
  plan: { ...EMPTY_PLAN }, // see plan-fields.js
  guide: null, // { modules: [{ name, code, description }], steps: [{ id, title, description, think }] }
  checks: {}, // { [stepId]: true }
  guideCreatedAt: null,
  submittedAt: null,
}

const draftKey = () => `codeguide:project-draft:${getCurrentStudent().uid}`

/** Local working copy; on a new device, start from the last state saved in Firestore. */
export async function getProjectDraft() {
  let draft = null
  try {
    draft = JSON.parse(localStorage.getItem(draftKey()) ?? 'null')
  } catch {
    draft = null
  }
  if (!draft) {
    try {
      const saved = await getDoc(doc(db, 'projects', getCurrentStudent().uid))
      if (saved.exists()) {
        const data = saved.data()
        draft = {
          plan: data.plan,
          guide: data.guide,
          checks: data.checks ?? {},
          guideCreatedAt: data.guideCreatedAt ?? null,
          submittedAt: data.submission?.submittedAt ?? null,
        }
      }
    } catch (error) {
      console.warn('Could not load the saved project:', error)
    }
  }
  return draft
    ? { ...EMPTY_PROJECT, ...draft, plan: { ...EMPTY_PROJECT.plan, ...draft.plan } }
    : structuredClone(EMPTY_PROJECT)
}

export async function saveProjectDraft(draft) {
  localStorage.setItem(draftKey(), JSON.stringify(draft))
}

// ---------- 02 프로젝트 가이드 (sent to Firestore / teacher) ----------

/**
 * Saved when the student presses "코드 가이드라인 만들기".
 * @param {{ plan, guide, guideCreatedAt, provider, model, messages }} data
 */
export async function publishProjectPlan({ plan, guide, guideCreatedAt, provider, model, messages }) {
  const logRef = doc(collection(db, 'projectLogs'))
  const log = newRecord({ step: STEP.project, action: '코드 가이드라인 만들기', plan, guide, provider, model, messages })
  const project = {
    ...owner(),
    step: STEP.project,
    plan,
    guide,
    guideCreatedAt,
    checks: {},
    submission: null,
    updatedAt: serverTimestamp(),
  }
  await writeWithCounter('guides', (tx) => {
    tx.set(logRef, log)
    tx.set(doc(db, 'projects', getCurrentStudent().uid), project)
  })
}

/** Saved when the student presses "현재 상태 제출": checked / unchecked steps. */
export async function submitProjectStatus({ plan, guide, checks }) {
  const steps = guide.steps.map((s) => ({ id: s.id, title: s.title, done: Boolean(checks[s.id]) }))
  const submission = {
    submittedAt: new Date().toISOString(),
    steps,
    doneCount: steps.filter((s) => s.done).length,
    total: steps.length,
  }
  await addMine('projectLogs', { step: STEP.project, action: '현재 상태 제출', plan, submission })
  await setDoc(
    doc(db, 'projects', getCurrentStudent().uid),
    { ...owner(), step: STEP.project, plan, guide, checks, submission, updatedAt: serverTimestamp() },
    { merge: true },
  )
  return submission
}

// ---------- 03 프로젝트 제출 ----------

/**
 * Saved when the student presses "선생님께 제출".
 * @param {{ plan, steps, fileName, notebook, original }} data
 *   steps: [{ id, title, done }]
 *   notebook: small copy of the .ipynb (cells' text only), original: the file text as it is (see notebook.js)
 * The record and the original file are two documents with the same id, written together.
 * The file is kept apart so that lists of records stay small.
 */
export async function addSubmission({ original, ...data }) {
  const ref = doc(collection(db, 'submissions'))
  const record = newRecord({ step: STEP.submit, ...data })
  const batch = writeBatch(db)
  batch.set(ref, record)
  batch.set(doc(db, 'submissionFiles', ref.id), {
    uid: getCurrentStudent().uid,
    fileName: data.fileName,
    content: original,
    createdAt: serverTimestamp(),
  })
  await batch.commit()
  return { id: ref.id, ...record, createdAt: record.clientCreatedAt }
}

/** The uploaded .ipynb file of a submission as text, or null when there is none. (owner or teacher) */
export async function getSubmissionFile(submissionId) {
  const snapshot = await getDoc(doc(db, 'submissionFiles', submissionId))
  return snapshot.exists() ? snapshot.data().content : null
}

export async function getLatestSubmission() {
  return (await listMine('submissions'))[0] ?? null
}

// ---------- teacher dashboard (administrators only, see firestore.rules) ----------

// ---------- 학생 정보 (users/{uid}: 반 · 번호 · 이름) ----------

function profileData(uid, email, { classNo, number, name }) {
  return { uid, email: email ?? '', name: name.trim().slice(0, 30), classNo, number, updatedAt: serverTimestamp() }
}

/** The student's own 반·번호·이름, saved once at sign-up (students cannot change them afterwards). */
export async function saveMyProfile(profile) {
  const user = auth?.currentUser
  if (!user) throw new Error('로그인이 필요합니다.')
  await setDoc(doc(db, 'users', user.uid), profileData(user.uid, user.email, profile))
}

/** Teacher: live map uid -> { uid, email, name, classNo, number }. Returns a function that stops listening. */
export function subscribeProfiles(onChange, onError) {
  return onSnapshot(
    collection(db, 'users'),
    (snapshot) => onChange(new Map(snapshot.docs.map((d) => [d.id, d.data()]))),
    onError,
  )
}

/**
 * Teacher: delete everything saved for one student — 반·번호·이름 (users), 문제풀기 (practice),
 * the plan (projects) and every record (questions, analyses, projectLogs, submissions + their files).
 * The sign-in account itself can only be deleted in the Firebase console (Authentication).
 * Returns how many documents were deleted.
 */
export async function deleteStudentData(uid) {
  const refs = [doc(db, 'users', uid), doc(db, 'practice', uid), doc(db, 'projects', uid)]
  for (const name of ['questions', 'analyses', 'projectLogs', 'submissions']) {
    const snapshot = await getDocs(query(collection(db, name), where('uid', '==', uid)))
    for (const d of snapshot.docs) {
      refs.push(d.ref)
      if (name === 'submissions') refs.push(doc(db, 'submissionFiles', d.id))
    }
  }
  // a batch holds at most 500 writes
  for (let i = 0; i < refs.length; i += 450) {
    const batch = writeBatch(db)
    refs.slice(i, i + 450).forEach((ref) => batch.delete(ref))
    await batch.commit()
  }
  return refs.length
}

/** Teacher: save (or fix) a student's 반·번호·이름. */
export async function saveStudentProfile(uid, email, profile) {
  await setDoc(doc(db, 'users', uid), profileData(uid, email, profile))
}


export const RECORD_COLLECTIONS = ['practice', 'questions', 'analyses', 'projectLogs', 'submissions']

/**
 * Live records of every student in all the record collections.
 * onChange receives { practice: [...], questions: [...], analyses: [...], projectLogs: [...], submissions: [...] } (newest first).
 * A collection that cannot be read (onError) counts as empty, so the others are still shown.
 * Returns a function that stops listening.
 */
export function subscribeAllRecords(onChange, onError) {
  const records = Object.fromEntries(RECORD_COLLECTIONS.map((name) => [name, []]))
  const loaded = new Set()
  const stops = RECORD_COLLECTIONS.map((name) =>
    onSnapshot(
      collection(db, name),
      (snapshot) => {
        records[name] = snapshot.docs
          .map((d) => ({ ...fromDoc(d), collection: name }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        loaded.add(name)
        if (loaded.size === RECORD_COLLECTIONS.length) onChange({ ...records })
      },
      (error) => {
        onError?.(error, name)
        loaded.add(name)
        if (loaded.size === RECORD_COLLECTIONS.length) onChange({ ...records })
      },
    ),
  )
  return () => stops.forEach((stop) => stop())
}

/** Delete one record (practice / questions / analyses / projectLogs / submissions). */
export async function deleteRecord(collectionName, id) {
  if (!RECORD_COLLECTIONS.includes(collectionName)) throw new Error(`Unknown collection: ${collectionName}`)
  if (collectionName === 'submissions') {
    // the uploaded file goes with its record
    const batch = writeBatch(db)
    batch.delete(doc(db, 'submissions', id))
    batch.delete(doc(db, 'submissionFiles', id))
    await batch.commit()
    return
  }
  await deleteDoc(doc(db, collectionName, id))
}
