# Security Specification — Account Fixed Firestore Rules

## 1. Data Invariants
1. **Strict Ownership**: Every document in `fixed_costs/{costId}` must have `user_id == request.auth.uid`, and `user_settings/{userId}` must have `userId == request.auth.uid` and `data.user_id == request.auth.uid`.
2. **Verified Authentication**: Every read, list, create, update, and delete requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Strict Schema & No Ghost Fields**: Every write must contain exact required keys (`hasAll` + `hasOnly`) matching `firebase-blueprint.json` and pass type, enum, regex, and boundary validations.
4. **Immutable Ownership & Timestamps**: `user_id` and `createdAt` cannot change after creation; `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
5. **Action-Scoped Updates**: Updates on `fixed_costs` are restricted to three explicit actions (`togglePaid`, `toggleRecurring`, `editDetails`), and updates on `user_settings` only allow changing `monthly_salary` and `updatedAt`.
6. **ID Poisoning Guard**: All document IDs (`costId`, `userId`) must match `^[a-zA-Z0-9_-]+$` and be at most 128 characters.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated read or write on `/fixed_costs/cost1`.
2. Authenticated user with `email_verified: false` attempting `create` on `/fixed_costs/cost1`.
3. Cross-user `get` or `list` without `user_id == request.auth.uid` filter.
4. Spoofed `user_id` on `create` (`user_id: "other-user"` while logged in as `"user-1"`).
5. Shadow/Ghost field injection (`isAdmin: true` or `extraField: 1`) on `create` or `update`.
6. Oversized `description` (> 120 chars) or empty `description` (`""`).
7. Negative `amount` (`-10`) or non-numeric `amount` (`"100"`).
8. Invalid `due_date` format (`"30/11/2026"` instead of `"2026-11-30"`).
9. Invalid enum value (`category: "Cripto"` or `cost_type: "investimento"`).
10. Client-forged timestamp (`createdAt` or `updatedAt` != `request.time`).
11. Modifying immutable `user_id` or `createdAt` during `update`.
12. Document ID poisoning (`costId` containing invalid characters or > 128 chars) or listing `/user_settings`.
