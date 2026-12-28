# Security Specification — Adarsha Shishu Kanan School

## 1. Data Invariants
1. All Firestore writes validate document IDs against `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
2. Admin access requires `request.auth != null`, `request.auth.token.email_verified == true`, and either the bootstrapped admin email (`anowarhossain1924@gmail.com`) or an existing `/admins/{uid}` document.
3. Unpublished notices (`published == false`) are readable only by admins; public queries must filter `published == true`.
4. Admission applications contain student/guardian PII (`guardianNID`, `phoneNumber`, `email`, `presentAddress`, `permanentAddress`). Public callers may only `create` new applications with `status == 'pending'`; `get`, `list`, `update`, and `delete` are restricted strictly to admins.
5. School info is stored solely at `/school_info/main` with bounded string fields and a bounded `facilities` array (`<= 30` items).
6. All entity validation helpers enforce exact required keys and strict `hasOnly(...)` allowed key sets plus string size caps to prevent shadow fields and resource poisoning.

## 2. The "Dirty Dozen" Rejected Payloads
1. **Unverified admin spoof**: `email == "anowarhossain1924@gmail.com"`, `email_verified == false` writing `/notices/n1` → `PERMISSION_DENIED`.
2. **Self-assigned admin role**: Signed-in non-admin creating `/admins/<uid>` with `role: "admin"` → `PERMISSION_DENIED`.
3. **Public admission read**: Unauthenticated `get` or `list` on `/admissions` → `PERMISSION_DENIED`.
4. **Pre-approved admission create**: Public `create` on `/admissions/ASK-100001` with `status: "approved"` → `PERMISSION_DENIED`.
5. **Admission shadow field**: Public `create` on `/admissions/ASK-100002` with extra field `isAdmin: true` → `PERMISSION_DENIED`.
6. **Admission immutable overwrite**: Admin `update` on `/admissions/ASK-100001` changing `submittedAt` or `id` → `PERMISSION_DENIED`.
7. **Unpublished notice leak**: Unauthenticated `get` on `/notices/draft-1` where `published == false` → `PERMISSION_DENIED`.
8. **Notice shadow field**: Admin `create` on `/notices/n2` with extra field `ghost: "bad"` → `PERMISSION_DENIED`.
9. **Notice oversized content**: Admin `create` on `/notices/n3` with `title` length > 300 chars → `PERMISSION_DENIED`.
10. **ID poisoning**: `create` on `/notices/<150-char-invalid-id!@#>` → `PERMISSION_DENIED`.
11. **Non-admin banner write**: Regular signed-in user updating `/banners/b1` → `PERMISSION_DENIED`.
12. **School info wrong doc ID / oversized facilities**: Writing `/school_info/other` or `facilities` array with > 30 elements → `PERMISSION_DENIED`.
