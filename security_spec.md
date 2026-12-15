# Security Specification (Payload-First TDD)

## 1. Data Invariants
1. Every `/orders/{orderId}` document must have `customerUid == request.auth.uid` on creation, initial `status == 1`, valid numeric/string bounds, and server timestamps (`request.time`).
2. Creating `/orders/{orderId}` must atomically create `/tracking/{trackCode}` in the same write batch (`existsAfter` + `getAfter` verification) with matching `orderId`, `trackCode`, `customerUid`, and `status == 1`, without exposing `phone` or `contactMethod` PII in `/tracking/{trackCode}`.
3. Only a verified admin/driver (`zonedz100@gmail.com` with `email_verified == true` or registered in `/admins/{uid}`) may list all orders or update order status (`1 -> 2 -> 3 -> 4`) and synchronize `/tracking/{trackCode}` atomically.
4. Once an order reaches terminal state `status == 4` (Delivered), non-admin updates are blocked; admins may correct states if necessary.
5. Customers can `get` or `list` ONLY their own `/orders` (`resource.data.customerUid == request.auth.uid`). Public `get` is permitted ONLY on single `/tracking/{trackCode}` documents (no `list` scraping) and `/settings/driver`.
6. `/admins/{userId}` cannot be self-created or modified by non-admin users (prevents privilege escalation).

## 2. Dirty Dozen Attack Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Order Create**: Creating `/orders/ord_1` when `request.auth == null`.
2. **Identity Spoofing on Order Create**: Signed-in user `uid_A` creates `/orders/ord_2` with `customerUid: "uid_B"`.
3. **Status Shortcutting on Create**: Creating `/orders/ord_3` with `status: 4` (Delivered) instead of `1`.
4. **Ghost/Shadow Field Injection**: Creating `/orders/ord_4` with all valid fields plus `"isVerified": true` or `"discount": 9999`.
5. **Orphaned Order Write (Missing Atomic Tracking)**: Creating `/orders/ord_5` without batch-creating `/tracking/{trackCode}`.
6. **Tracking Hijack / Spoofed Link**: Creating `/orders/ord_6` paired with `/tracking/9999` where `tracking.orderId != "ord_6"`.
7. **PII Scraping via List**: Non-admin user calls `list` on `/orders` without `where("customerUid", "==", uid)` or queries `/tracking` via `list`.
8. **Cross-User PII Read**: Signed-in non-admin user `uid_A` attempts `get` on `/orders/ord_belonging_to_uid_B`.
9. **Resource Poisoning (Oversized ID / String)**: Creating `/orders/ord_7` with a 500-char `orderId` or invalid chars (`../admin`) or 5000-char `pickup`.
10. **Client Timestamp Forgery**: Creating `/orders/ord_8` with `createdAt` set to a forged client timestamp instead of `request.time`.
11. **Customer Self-Approval Update**: Customer `uid_A` tries to update `/orders/ord_A` `status` from `1` to `2` or alter `price`.
12. **Self-Assigned Admin Escalation**: Non-admin user tries to write `/admins/{theirUid}` with `role: "admin"` or spoof an unverified email.
