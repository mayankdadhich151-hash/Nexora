# NEXORA Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: Every unmatched path is denied (`allow read, write: if false;`).
2. **Admin RBAC**: Only the bootstrapped verified admin (`mayankdadhich151@gmail.com` with `email_verified == true`) or UIDs present in `/admins/{uid}` have administrative privileges. Users can NEVER assign themselves `role: 'admin'`.
3. **PII Isolation**: `/users/{userId}`, `/orders/{orderId}`, `/suppliers/{supplierId}`, `/newsletter/{subscriberId}`, and `/contactMessages/{messageId}` are strictly restricted so non-owners cannot read or list another user's PII.
4. **Order Integrity**: Customers can create orders ONLY for their own `userId == request.auth.uid`, with initial status `'Order Placed'`, matching `request.time`, and valid bounded items. Customers cannot self-approve `'Delivered'` or forge `'verified'` payment status on COD orders.
5. **Terminal State Locking**: Once an order reaches `'Delivered'` or `'Cancelled'`, non-admin users cannot mutate it.
6. **Review Integrity**: Reviews require a signed-in verified user (`userId == request.auth.uid`), an existing product (`exists(/databases/$(database)/documents/products/$(productId))`), and rating `1..5`.
7. **ID Poisoning & Volumetric Guards**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars). Every string and array field has explicit `.size()` upper bounds.
8. **Atomicity**: Order creation verifies atomic creation of its corresponding `/orderTracking/{orderNumber}` document (`existsAfter`) so tracking is always synchronized without exposing PII.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Admin Role**: `POST /users/{uid}` with `role: "admin"` -> MUST FAIL (`PERMISSION_DENIED`).
2. **PII Cross-User Read**: `GET /users/{otherUid}` as normal signed-in user -> MUST FAIL.
3. **Blanket Order List Scraping**: `LIST /orders` without `where('userId', '==', uid)` -> MUST FAIL.
4. **Shadow Ghost Field Injection**: `CREATE /reviews/{id}` with extra field `isVerifiedAdmin: true` -> MUST FAIL via `hasOnly()`.
5. **Email Spoofing (Unverified Admin Email)**: Request with `email: "mayankdadhich151@gmail.com"` and `email_verified: false` -> MUST FAIL.
6. **Orphaned Review Creation**: `CREATE /reviews/{id}` referencing non-existent `productId: "fake-999"` -> MUST FAIL via `exists()`.
7. **Client Timestamp Forgery**: `CREATE /orders/{id}` with backdated `createdAt` (`!= request.time`) -> MUST FAIL.
8. **Order Status Shortcutting**: Customer `UPDATE /orders/{id}` setting `status: "Delivered"` -> MUST FAIL.
9. **Terminal Order Mutation**: Customer `UPDATE /orders/{id}` on already `'Cancelled'` order -> MUST FAIL.
10. **ID Poisoning**: `CREATE /reviews/<200-char-invalid-id!@#>` -> MUST FAIL via `isValidId()`.
11. **Supplier Margin Leak**: Non-admin `GET` or `LIST /suppliers` -> MUST FAIL.
12. **Value Poisoning on Update**: Customer `UPDATE /users/{uid}` setting `wishlist` to a non-list or >50 items -> MUST FAIL via `isValidUserProfile()`.
