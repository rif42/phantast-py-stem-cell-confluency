# Phantast Check Server

Cloudflare Worker endpoint for machine status checking with HMAC-signed responses.

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/check?id=<machine_id>` | Get machine status with HMAC signature |
| GET | `/` | Show API help |

## Query Parameters

| Parameter | Required | Description |
|-----------|----------|-------------|
| `id` | Yes | Machine identifier |

## Response Format

```json
{
  "status": "ok" | "kill" | "unkill",
  "ts": 1699564800,
  "sig": "a1b2c3d4e5f6..."
}
```

- `status`: Machine status (`ok`, `kill`, or `unkill`)
- `ts`: Unix timestamp
- `sig`: HMAC-SHA256 signature (hex-encoded)

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `HMAC_SECRET` | Yes | Secret key for HMAC signing |
| `DEBUG` | No | Enable debug logging (`true`) |

## Local Development

```bash
# Install dependencies
cd server
npm install

# Set environment variable
export HMAC_SECRET="your-secret-key"

# Run dev server
npm run dev
```

The worker will be available at `http://localhost:8787`

## Testing

```bash
# Local test
curl "http://localhost:8787/check?id=machine-001"

# With debug logging
DEBUG=true npm run dev
curl "http://localhost:8787/check?id=machine-001"
```

## Deployment

### Quick Deploy

```bash
cd server
npm install
npm run deploy
```

### With Secrets

```bash
# Set HMAC_SECRET (interactive)
wrangler secret put HMAC_SECRET

# Or via environment
HMAC_SECRET="your-secret" npm run deploy
```

### Production Deploy

```bash
npm run deploy:production
```

## Verifying Signatures

```python
import hmac
import hashlib

def verify_signature(machine_id, status, ts, signature, secret):
    """Verify HMAC-SHA256 signature"""
    payload = f"{machine_id}:{status}:{ts}"
    expected = hmac.new(
        secret.encode(),
        payload.encode(),
        hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(expected, signature)
```

```javascript
// JavaScript verification
import { createHmac } from 'crypto';

function verifySignature(machineId, status, ts, signature, secret) {
  const payload = `${machineId}:${status}:${ts}`;
  const expected = createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expected)
  );
}
```

## CORS

CORS headers are included for development testing:
- `Access-Control-Allow-Origin: *`
- `Access-Control-Allow-Methods: GET, OPTIONS`
- `Access-Control-Allow-Headers: Content-Type, Authorization`

## License

MIT
