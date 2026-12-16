# SocialGen Pro — Security Specification

## 1. Data Invariants
1. A `Workspace` cannot be created with an `ownerUid` different from `request.auth.uid`.
2. Every subcollection document (`posts`, `brandKits`, `templates`, `accounts`, `bioLinks`, `leads`, `inboxComments`, `members`) belongs to a valid existing `Workspace` verified via `exists()` / `get()` (Master Gate).
3. `users/{userId}` contains PII (`email`) and is strictly readable and writable only by `request.auth.uid == userId` with `email_verified == true`.
4. `SocialPost.title` is strictly `<= 100` chars, `SocialPost.description` is `<= 500` chars, and `hashtags` / `platforms` arrays are bounded (`size() <= 15` and `size() <= 7`).
5. `createdAt` and `authorUid`/`ownerUid` are immutable after document creation and `createdAt`/`updatedAt` must match `request.time`.
6. Once a `SocialPost` reaches terminal state `'archived'`, no further mutations are allowed.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated read/write**: Read `/workspaces/ws1/posts/p1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified email write**: Create workspace with `auth.token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing**: Create post with `authorUid: "victim_uid"` while signed in as `"attacker_uid"` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Create post with extra `{ isAdmin: true }` or `{ isVerified: true }` -> `PERMISSION_DENIED`.
5. **Cross-Tenant Scraping (`list`)**: List `/workspaces` without `ownerUid == request.auth.uid` -> `PERMISSION_DENIED`.
6. **PII Leak**: Read `/users/other_uid` as `"attacker_uid"` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Write `/workspaces/ws1/posts/` + 200-char ID or invalid characters `$%^` -> `PERMISSION_DENIED`.
8. **Size Overflow (Denial of Wallet)**: Create post with 200-char `title` (limit 100) or 1000-char `description` (limit 500) -> `PERMISSION_DENIED`.
9. **Unbounded Array Attack**: Create post with `hashtags` of 20 items (limit 15) or non-string first element -> `PERMISSION_DENIED`.
10. **Immortal Field Tampering**: Update post attempting to change `createdAt` or `authorUid` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Create post with client-forged `createdAt` timestamp instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
12. **Terminal State Mutation**: Update post whose existing `status == 'archived'` -> `PERMISSION_DENIED`.
