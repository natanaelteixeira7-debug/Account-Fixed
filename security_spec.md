# Security Specification — Account Fixed Firestore Rules

## 1. Data Invariants
1. **Strict Ownership**: Every document in `fixed_costs/{costId}` and `monthly_incomes/{incomeId}` must have `user_id == request.auth.uid`, and `user_settings/{userId}` must have `userId == request.auth.uid` and `data.user_id == request.auth.uid`.
2. **Verified Authentication**: Every read, list, create, update, and delete requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Strict Schema & No Ghost Fields**: Every write must contain exact required keys (`hasAll` + `hasOnly`) matching `firebase-blueprint.json` and pass type, enum, regex, and boundary validations.
4. **Immutable Ownership & Timestamps**: `user_id`, `month_key` (on `monthly_incomes`), and `createdAt` cannot change after creation; `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
5. **Action-Scoped Updates**: Updates on `fixed_costs` are restricted to three explicit actions (`togglePaid`, `toggleRecurring`, `editDetails`); updates on `user_settings` only allow updating `monthly_salary` or `meal_allowance` (each paired with `updatedAt`); updates on `monthly_incomes` only allow toggling/updating 13th salary (`include_thirteenth`, `thirteenth_amount`, `updatedAt`) or extra income (`extra_amount`, `extra_note`, `updatedAt`).
6. **Month & 13th Salary Integrity**: `month_key` must match `YYYY-MM`, and `include_thirteenth == true` is permitted only in November (`-11`) or December (`-12`).
7. **ID Poisoning Guard**: All document IDs (`costId`, `userId`, `incomeId`) must match `^[a-zA-Z0-9_-]+$` and be at most 128 characters.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated read or write on `/fixed_costs/cost1` or `/monthly_incomes/uid_2026-11`.
2. Authenticated user with `email_verified: false` attempting `create` on `/fixed_costs/cost1` or `/monthly_incomes/uid_2026-11`.
3. Cross-user `get` or `list` without `user_id == request.auth.uid` filter.
4. Spoofed `user_id` on `create` (`user_id: "other-user"` while logged in as `"user-1"`).
5. Shadow/Ghost field injection (`isAdmin: true` or `extraField: 1`) on `create` or `update`.
6. Oversized `description` (> 120 chars), empty `description` (`""`), or oversized `extra_note` (> 80 chars).
7. Negative `amount`, `thirteenth_amount`, or `extra_amount` (`-10`) or non-numeric values (`"100"`).
8. Invalid `due_date` format (`"30/11/2026"`) or invalid `month_key` (`"2026-13"`).
9. Enabling `include_thirteenth: true` outside November or December (e.g. `"2026-06"`).
10. Client-forged timestamp (`createdAt` or `updatedAt` != `request.time`).
11. Modifying immutable `user_id`, `month_key`, or `createdAt` during `update`.
12. Document ID poisoning (`costId` or `incomeId` containing invalid characters or > 128 chars) or listing `/user_settings`.
