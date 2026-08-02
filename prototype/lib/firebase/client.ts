import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, signInAnonymously } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  serverTimestamp,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import type { Mission } from "../missions";

const firebaseConfig = {
  apiKey: "AIzaSyC65wNAawgX_SH9AGIp86JWlPez_GozyQw",
  authDomain: "setapak-32685.firebaseapp.com",
  projectId: "setapak-32685",
  storageBucket: "setapak-32685.firebasestorage.app",
  messagingSenderId: "930654753710",
  appId: "1:930654753710:web:ddc6cb92e8e917f4d96e3f",
};

const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
const firebaseAuth = getAuth(firebaseApp);
const firestore = getFirestore(firebaseApp);

export type SetapakCloudState = {
  nickname: string | null;
  age: number | null;
  completedMissions: number[];
  completedLetters: string[];
};

export async function ensureAnonymousFirebaseUser() {
  await firebaseAuth.authStateReady();
  if (firebaseAuth.currentUser) return firebaseAuth.currentUser.uid;
  const credential = await signInAnonymously(firebaseAuth);
  return credential.user.uid;
}
export async function loadSetapakCloudState(
  userId: string,
): Promise<SetapakCloudState> {
  const profileRef = doc(firestore, "users", userId);
  const [profile, missionsSnapshot, lettersSnapshot] = await Promise.all([
    getDoc(profileRef),
    getDocs(collection(profileRef, "missionProgress")),
    getDocs(collection(profileRef, "letterProgress")),
  ]);

  const profileData = profile.data();
  return {
    nickname:
      typeof profileData?.nickname === "string" ? profileData.nickname : null,
    age: typeof profileData?.age === "number" ? profileData.age : null,
    completedMissions: missionsSnapshot.docs
      .map((item) => item.data().missionId)
      .filter((value): value is number => Number.isInteger(value)),
    completedLetters: lettersSnapshot.docs
      .map((item) => item.data().letter)
      .filter((value): value is string => typeof value === "string"),
  };
}

export async function saveSetapakProfile(
  userId: string,
  profile: { nickname: string; age: number },
) {
  await setDoc(
    doc(firestore, "users", userId),
    {
      nickname: profile.nickname,
      age: profile.age,
      curriculumVersion: 2,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function saveSetapakMission(
  userId: string,
  mission: Mission,
) {
  await setDoc(
    doc(firestore, "users", userId, "missionProgress", String(mission.id)),
    {
      missionId: mission.id,
      missionCode: mission.code,
      worldId: mission.worldId,
      missionLevel: mission.level,
      curriculumVersion: 2,
      status: "completed",
      completedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function saveSetapakLetter(userId: string, letter: string) {
  await setDoc(
    doc(firestore, "users", userId, "letterProgress", letter),
    {
      letter,
      status: "completed",
      recognized: true,
      soundPracticed: true,
      tracedUpper: true,
      tracedLower: true,
      recordingTried: true,
      completedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function migrateLocalProgressToFirestore(
  userId: string,
  input: {
    nickname: string;
    age: number;
    missions: Mission[];
    letters: string[];
  },
) {
  await saveSetapakProfile(userId, {
    nickname: input.nickname,
    age: input.age,
  });
  await Promise.all([
    ...input.missions.map((mission) =>
      saveSetapakMission(userId, mission),
    ),
    ...input.letters.map((letter) => saveSetapakLetter(userId, letter)),
  ]);
}

export async function clearSetapakCloudData(userId: string) {
  const profileRef = doc(firestore, "users", userId);
  const collections = await Promise.all([
    getDocs(collection(profileRef, "missionProgress")),
    getDocs(collection(profileRef, "letterProgress")),
    getDocs(collection(profileRef, "assessments")),
  ]);
  const batch = writeBatch(firestore);
  for (const snapshot of collections) {
    for (const item of snapshot.docs) batch.delete(item.ref);
  }
  batch.delete(profileRef);
  await batch.commit();
}
