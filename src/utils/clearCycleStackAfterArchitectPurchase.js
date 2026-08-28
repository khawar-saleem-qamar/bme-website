import { doc, getDoc, updateDoc, deleteField } from "firebase/firestore";
import { firestore } from "../firebase";

/**
 * After Architect (yearly) payment succeeds: drop a leftover monthly/trial
 * cycle stack. Do not touch a real yearly focus stack (`yearlyStack: true`).
 */
export async function clearCycleStackAfterArchitectPurchase(uid) {
  if (!uid) return;
  try {
    const userRef = doc(firestore, "users", uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) return;
    const selected = snap.data().selectedPrebuildStack;
    if (!selected || selected.yearlyStack === true) return;
    await updateDoc(userRef, {
      selectedPrebuildStack: deleteField(),
    });
  } catch (err) {
    console.warn(
      "Could not clear cycle stack after Architect purchase:",
      err?.message || err,
    );
  }
}
