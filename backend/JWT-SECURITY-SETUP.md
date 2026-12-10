# JWT hardening
Add JWT_SESSION_MAX_AGE_SECONDS=2592000 to private .env (optional default).
Existing tokens without sessionExp are rejected: deploy all instances together and require login again. Rotate exposed secrets before deployment. No database migration needed. Run typecheck/build and integration tests.
