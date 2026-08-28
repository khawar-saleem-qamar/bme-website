# Tutor Onboarding — Firebase Integration Summary

This document describes the end-to-end tutor onboarding flow, the files
involved, and the Firebase data layout (Auth, Firestore, Storage) that
each step writes to.

---

## 1. High-Level Flow

```
SpecialistInfo
        |
        v
SpecialistForm                          (signup: Firebase Auth + Firestore)
        |
        v
SpecialistAbout (Section 1: Personal)   (Firestore + Storage profile photo)
        |
        v
SpecialistAbout (Section 2: Professional)  (Firestore)
        |
        v
SpecialistAbout (Section 3: Teaching)   (Firestore subcollections + array)
        |
        v
SpecialistAboutSection3Outside          (Yes / No -> Firestore bool)
        |
        +-- Yes --> SpecialistSubjectForm  (Firestore + Storage; subjects)
        |                |
        +----------------+
                         v
            TutorTutoringChoices         (read-only summary)
                         |
                         v
        SpecialistAbout (Section 4: Verification)
```

Every step writes into the same Firestore document keyed by the tutor's
Firebase Auth UID: `tutorAccounts/{uid}`.

---

## 2. Step-by-Step Details

### 2.1 SpecialistForm (`src/Tutor/tutorPages/specialistForm/specialistForm.jsx`)

Purpose: Create the tutor account.

Fields (all required, validated client-side):
- `fullName` (must contain first + last)
- `workEmail` (basic email regex)
- `password` (min 6 chars)
- `confirmPassword` (must match)

Flow:
1. `createUserWithEmailAndPassword(auth, workEmail, password)`.
2. `setDoc(doc(firestore, "tutorAccounts", user.uid), { uid, name, email, specialistType, created_at })`.
3. Store `uid` and `tutorUid` in `localStorage`, dispatch `authChange`.
4. Navigate to `/specialist-about?section=personal`.

Errors are surfaced with `toast.error()` (react-hot-toast).

---

### 2.2 SpecialistAbout — Section 1 (Personal)

File: `specialistAboutSectionPages/specialistAboutSection1.jsx` (forwardRef)

Fields (all required):
- Full Name, Nationality, Country of Residence, City, Phone Number, Profile Photo (<= 5MB JPG/PNG)

Save flow when "Save and Continue" is clicked in the parent
`specialistAbout.jsx`:
1. Validate all six fields.
2. Upload photo to Storage at
   `tutorAccounts/{uid}/profile/profile-{timestamp}.{ext}` and capture
   the download URL.
3. Merge into Firestore at `tutorAccounts/{uid}`:
   ```js
   {
     personal: { fullName, nationality, country, city, phone, photoUrl },
     photoUrl,
     personal_completed_at: serverTimestamp(),
   }
   ```
4. Advance to Section 2.

---

### 2.3 SpecialistAbout — Section 2 (Professional)

File: `specialistAboutSectionPages/specialistAboutSection2.jsx` (forwardRef)

Fields (all required):
- Job Title / Role
- Current Employer or Institution
- Years of Experience (numeric, >= 0)
- LinkedIn Profile URL (must start with http(s))
- Work Email (email regex)
- Professional Bio (>= 20 chars)

Save flow:
1. Validate.
2. Merge into `tutorAccounts/{uid}`:
   ```js
   {
     professional: { jobTitle, employer, yearsExperience, linkedinUrl, workEmail, professionalBio },
     professional_completed_at: serverTimestamp(),
   }
   ```
3. Advance to Section 3.

---

### 2.4 SpecialistAbout — Section 3 (Teaching)

Files:
- `specialistAboutSectionPages/specialistAboutSection3.jsx` (forwardRef)
- `specialistAboutSectionPages/TeachingSelectionDialog.jsx`
- `specialistAboutSectionPages/TeachingTimeClock.jsx`

Three buttons open a dialog that lets the tutor pick items, days, and times:
- Courses        -> Firestore subcollection `selectedCourses`
- Devices        -> Firestore subcollection `selectedDevices`
- BMEssence Guides -> Firestore subcollection `selectedGuides`

Per-dialog rules:
- Multiple items per category allowed.
- Each item requires exactly 2 days.
- Each selected day requires both start and end times (no defaults).
- End time must be after start time.
- 30-minute conflict rule (strict gap > 30 min) checked:
  - Among items being edited in the dialog.
  - Against already-saved items in the other two categories.
  - Also against outside subjects (where applicable).
- All validation errors surface as `toast.error()`.

When the dialog's "Confirm & Submit" is clicked, the parent's
`handleConfirm`:
1. Deletes any items the tutor removed from the category.
2. For each selected item, writes a doc at
   `tutorAccounts/{uid}/{subcollection}/{slug}` where `slug` is a
   lowercase, hyphenated form of the item name (stable id):
   ```js
   {
     type: "course" | "device" | "guide",
     selectedItemId: slug,
     itemName,
     schedules: { days: { Monday: { start, end }, ... } },
     updated_at: serverTimestamp(),
   }
   ```
3. Rebuilds the top-level `teachingSelections` array on the user doc
   and writes it with `setDoc({...}, { merge: true })`:
   ```js
   teachingSelections: [
     { type: "course",  selectedItemId, itemName },
     { type: "device",  selectedItemId, itemName },
     { type: "guide",   selectedItemId, itemName },
     ...
   ]
   ```

`save()` (the ref method called by the outer "Save and Continue"
button) requires at least one category to have at least one saved
item; otherwise it toasts an error. On success it stamps
`teaching_completed_at: serverTimestamp()` and the parent navigates to
`/specialist-outside-subjects`.

---

### 2.5 SpecialistAboutSection3Outside

File: `specialistAboutSectionPages/specialistAboutSection3Outside.jsx`

The "Do you want to teach outside subjects?" gate.

- **Yes** click:
  1. Merge `{ outsideSubject: true, outsideSubject_updated_at: serverTimestamp() }`
     into `tutorAccounts/{uid}`.
  2. Navigate to `/specialist-subject-form`.

- **No** click:
  1. Merge `{ outsideSubject: false, outsideSubject_updated_at: serverTimestamp() }`.
  2. Navigate to `/tutor-tutoring-choices`.

Both buttons disable while the write is in flight; errors are toasted.

---

### 2.6 SpecialistSubjectForm (outside subjects)

File: `specialistAboutSectionPages/specialistSubjectForm.jsx`

Multiple subjects allowed. Per subject (all required):
- Title (unique within submission)
- Description (>= 20 chars)
- Exactly 2 days with both start/end times (no defaults; end > start)
- At least one teaching material (PDF / PPT / PPTX / DOC / DOCX)
- One subject image (<= 5MB)

30-minute conflict rule applied:
- Between subjects in the current submission.
- Against every saved item across `selectedCourses`, `selectedDevices`,
  `selectedGuides`, and existing `outsideSubject` docs.
- Also enforced at clock-pick time (toasts and rejects the change).

On "Confirm & Submit":
1. Validate all subjects.
2. Fetch existing teaching slots (for the cross-category conflict
   check).
3. For each subject, in order:
   - Allocate a Firestore auto-id via
     `doc(collection(firestore, "tutorAccounts", uid, "outsideSubject"))`.
   - Upload image to Storage:
     `tutorAccounts/{uid}/outsideSubject/{subjectId}/image-{ts}.{ext}`.
   - Upload each material file:
     `tutorAccounts/{uid}/outsideSubject/{subjectId}/materials/{ts}-{name}`.
   - Write the subject doc:
     ```js
     {
       type: "outsideSubject",
       selectedItemId: subjectId,
       itemName: title,
       title,
       description,
       schedules: { days: {...} },
       imageUrl,
       materials: [{ name, url }, ...],
       created_at, updated_at,
     }
     ```
4. Append new entries to the top-level `teachingSelections` using
   `arrayUnion(...)` + stamp `outsideSubject_completed_at`.
5. Navigate to `/tutor-tutoring-choices`.

---

### 2.7 TutorTutoringChoices

File: `specialistAboutSectionPages/TutorTutoringChoices.jsx`

Read-only summary page.

On mount it queries all four subcollections under
`tutorAccounts/{uid}`:
- `selectedCourses` -> label "Course"
- `selectedDevices` -> label "Device"
- `selectedGuides` -> label "Guide"
- `outsideSubject` -> label "Specialist Subject" (with a "Goes live
  after review" note)

Each doc is rendered with its `itemName/title` and its
`schedules.days` table.

"Save and Continue" navigates to
`/specialist-about?section=verification&sub=1` (Section 4 —
Verification).

---

### 2.8 SpecialistAbout — Section 4 (Verification)

File: `specialistAboutSectionPages/specialistAboutSection4.jsx`

Final verification screen handled by the existing UI; no extra
Firestore writes here today.

---

## 3. Firestore Data Shape Cheat Sheet

```
tutorAccounts/{uid}
├─ uid, name, email, specialistType, created_at        (SpecialistForm)
├─ personal: { fullName, nationality, country, city, phone, photoUrl }
├─ photoUrl
├─ personal_completed_at                               (Section 1)
├─ professional: { jobTitle, employer, yearsExperience,
│                  linkedinUrl, workEmail, professionalBio }
├─ professional_completed_at                           (Section 2)
├─ teachingSelections: [
│      { type: "course",          selectedItemId, itemName },
│      { type: "device",          selectedItemId, itemName },
│      { type: "guide",           selectedItemId, itemName },
│      { type: "outsideSubject",  selectedItemId, itemName },
│      ...
│   ]
├─ teaching_completed_at                               (Section 3)
├─ outsideSubject (bool), outsideSubject_updated_at    (Outside gate)
├─ outsideSubject_completed_at                         (SpecialistSubjectForm)
│
├─ selectedCourses/{slug}
│     { type: "course",  selectedItemId, itemName,
│       schedules: { days: { Day: { start, end } } },
│       updated_at }
├─ selectedDevices/{slug}
│     { type: "device", ... }
├─ selectedGuides/{slug}
│     { type: "guide", ... }
└─ outsideSubject/{auto-id}
      { type: "outsideSubject", selectedItemId, itemName,
        title, description,
        schedules: { days: { Day: { start, end } } },
        imageUrl,
        materials: [{ name, url }, ...],
        created_at, updated_at }
```

### Subcollection doc ids
- `selectedCourses`, `selectedDevices`, `selectedGuides`: deterministic
  slug of the item name (e.g. `magnetic-resonance-imaging-mri`). Stable,
  so re-saving the same item overwrites instead of duplicating.
- `outsideSubject`: Firestore auto-generated ids, because titles are
  user-entered and not guaranteed unique long-term.

### `teachingSelections` shape
Each entry is one of:
```js
{ type: "course" | "device" | "guide" | "outsideSubject",
  selectedItemId: <doc id in the matching subcollection>,
  itemName: <human-readable name> }
```

---

## 4. Firebase Storage Layout

```
tutorAccounts/{uid}/
├─ profile/profile-{timestamp}.{ext}                       (Section 1)
└─ outsideSubject/{subjectId}/
   ├─ image-{timestamp}.{ext}                              (subject image)
   └─ materials/{timestamp}-{filename}                     (teaching materials)
```

All file URLs are persisted into the matching Firestore docs (e.g.
`personal.photoUrl`, outside subject `imageUrl` and `materials[].url`).

---

## 5. Conflict Rule (Teaching Schedule)

A slot is `(day, start, end)`. Two slots **conflict** if they fall on
the same day AND the gap between them is 30 minutes or less. Stated
strictly:

```
no conflict iff   endA + 30 < startB   OR   endB + 30 < startA
```

This rule is enforced:
- At time-pick time in both the teaching selection dialog and the
  outside-subject form (immediate toast feedback, rejects the change).
- At final confirm in both flows (full sweep across all items in the
  current submission + all items already saved across every teaching
  subcollection).

Result: a course on Monday 12:30–14:30 will block any other course,
device, guide, or outside subject from being placed on Monday between
12:00 and 15:00.

---

## 6. Common Helpers / Conventions

- **UID resolution** (used by every save-side file):
  ```js
  auth.currentUser?.uid
    || localStorage.getItem("tutorUid")
    || localStorage.getItem("uid")
  ```
- **All writes** use `setDoc(..., { merge: true })` (or `arrayUnion`)
  so that no prior section's data is overwritten.
- **All errors** are surfaced as `toast.error()` from `react-hot-toast`.
  Each page (or the closest parent route) mounts a
  `<Toaster position="top-center" />`.
- **Loading state**: section ref components and submit buttons disable
  themselves during async writes and show a `"Saving..."` label.
- **Validation messages** use `Subject N: ...` / item names so the
  tutor knows exactly which field/item failed.
- **Navigation** between sections is driven by `useSearchParams` on
  `specialistAbout.jsx`; the outer "Save and Continue" only advances
  if the active section's `save()` ref method returns
  `{ success: true }`.

---

## 7. Files Touched by the Integration

```
src/firebase.js                                            (existing)
src/Tutor/tutorPages/specialistForm/specialistForm.jsx
src/Tutor/tutorPages/SpecialistAboutSections/specialistAbout.jsx
src/Tutor/tutorPages/SpecialistAboutSections/specialistAboutSectionPages/
    specialistAboutSection1.jsx
    specialistAboutSection2.jsx
    specialistAboutSection3.jsx
    specialistAboutSection3Outside.jsx
    specialistAboutSection4.jsx                            (unchanged)
    specialistSubjectForm.jsx
    TeachingSelectionDialog.jsx
    TeachingTimeClock.jsx                                  (unchanged)
    TutorTutoringChoices.jsx
```

Updated CSS files: `specialistForm.css`, `specialistAboutSection1.css`,
`specialistAboutSection2.css`, `tutorTutoringChoices.css`.
