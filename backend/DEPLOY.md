
## Database credentials (agent deploy, 2026-12-05)
The Atlas database user password is held in the vault and is never shown to the agent, so it cannot be
pasted into a single MONGO_URI string. Instead set MONGO_USER, MONGO_HOST, MONGO_DB and MONGO_PASS on the
service; index.js composes the mongodb+srv URI from them when MONGO_URI is absent. MONGO_URI still wins if set.
