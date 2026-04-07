# Decisions - License Kill System

## Session: ses_29a437e87ffe2HpbCaFVDqf8ZK

### Architecture
- Worker URL: `https://license.phantastlab.com`
- KV schema: `{machine_id, status, nickname, first_seen, last_seen}`
- Cache path: User's AppData dir (pure Python, no QSettings)
- Admin auth: Bearer token in Authorization header
