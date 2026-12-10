# Core audit logging
Copy backend/src into the existing backend. No existing files are replaced. No new dependencies.
Run npm run typecheck and npm run build. No events are emitted until integration.
For production, create the collection and indexes before transactional writes using an authorized migration account. In mongosh connected to the intended database:
```
if (!db.getCollectionNames().includes('audit_logs')) db.createCollection('audit_logs');
db.audit_logs.createIndex({createdAt:-1,_id:-1});
db.audit_logs.createIndex({actorId:1,createdAt:-1});
db.audit_logs.createIndex({action:1,createdAt:-1});
db.audit_logs.createIndex({severity:1,createdAt:-1});
db.audit_logs.createIndex({resourceType:1,resourceId:1,createdAt:-1});
db.audit_logs.createIndex({requestId:1});
```
Use record(input, session) inside critical transactions; do not emit success logs before commit. Use recordBestEffort outside transactions only; false indicates a lost audit event and must be monitored. Request IDs must be server-generated UUIDs or null. Actor IDs and roles must be verified, not supplied by clients. No TTL, read API or external log sink yet. Model immutability is not database tamper protection.
