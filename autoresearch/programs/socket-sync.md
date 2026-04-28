# Program: socket-sync

Improve multiplayer state synchronization and reconnect resilience.

Primary score:
- `socket_contract_score`
- future browser/socket E2E pass rate

Allowed edit surfaces:
- `server/src/index.ts`
- `server/src/rooms/roomManager.ts`
- `server/src/types.ts`
- `client/src/store/gameStore.ts`
- socket metric and integration test files

Instructions:
- Keep the server authoritative.
- Every new client emit must be declared, handled, and covered by a metric.
- Every new server emit must be declared and listened to, or intentionally ignored with a metric exception.
