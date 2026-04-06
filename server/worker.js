/**
 * Cloudflare Worker - Machine Status Check Endpoint
 * 
 * Handles GET /check?id=<machine_id> requests
 * Returns HMAC-signed JSON responses
 */

const HELP_TEXT = `Usage: GET /check?id=<machine_id>

Query Parameters:
  id (required): Machine identifier

Returns:
  {
    "status": "ok" | "kill" | "unkill",
    "ts": <unix_timestamp>,
    "sig": "<hmac_sha256_hex>"
  }

Environment Variables:
  HMAC_SECRET: Secret key for HMAC signing (required)
  DEBUG: Enable debug logging (optional)
`;

/**
 * Generate HMAC-SHA256 signature
 * @param {string} data - Data to sign
 * @param {string} secret - Secret key
 * @returns {Promise<string>} Hex-encoded HMAC
 */
async function signHmac(data, secret) {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  const messageData = encoder.encode(data);
  
  const key = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  
  const signature = await crypto.subtle.sign('HMAC', key, messageData);
  return Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Determine status based on machine_id
 * @param {string} machineId 
 * @returns {string} "ok" | "kill" | "unkill"
 */
function determineStatus(machineId) {
  // Kill list - add machine IDs here to block them
  const KILL_LIST = [
    "abbdab9e49e834a63107e0aa9d7522a68fcc8397baf805dc85c3811a5f253faf"
  ];
  
  if (KILL_LIST.includes(machineId)) {
    return "kill";
  }
  
  // Default: allow (ok)
  return "ok";
}

/**
 * Handle GET /check request
 * @param {Request} request 
 * @returns {Response}
 */
async function handleCheck(request, env) {
  const url = new URL(request.url);
  const machineId = url.searchParams.get('id');
  
  if (!machineId) {
    return new Response(JSON.stringify({
      error: "Missing required parameter: id"
    }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders() }
    });
  }
  
  const secret = env.HMAC_SECRET;
  if (!secret) {
    return new Response(JSON.stringify({
      error: "HMAC_SECRET environment variable not configured"
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders() }
    });
  }

  const ts = Math.floor(Date.now() / 1000);
  const status = determineStatus(machineId);

  // Create payload for signing: f"{status}:{timestamp}"
  const payload = `${status}:${ts}`;
  const sig = await signHmac(payload, secret);

  const response = {
    status,
    ts,
    sig
  };

  if (env.DEBUG && env.DEBUG !== "") {
    console.log(`[DEBUG] Machine: ${machineId}, Status: ${status}, Timestamp: ${ts}, Signature: ${sig}`);
  }
  
  return new Response(JSON.stringify(response), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders() }
  });
}

/**
 * CORS headers for development testing
 * @returns {Object} CORS headers
 */
function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  };
}

/**
 * Handle OPTIONS preflight requests
 * @returns {Response}
 */
async function handleOptions() {
  return new Response(null, {
    status: 204,
    headers: corsHeaders()
  });
}

/**
 * Handle root request - show help
 * @returns {Response}
 */
async function handleRoot() {
  return new Response(HELP_TEXT, {
    status: 200,
    headers: { 
      'Content-Type': 'text/plain',
      ...corsHeaders()
    }
  });
}

/**
 * Main fetch handler
 * @param {Request} request 
 * @param {Env} env 
 * @param {Object} ctx 
 * @returns {Response}
 */
async function fetch(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '');
  
  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    return handleOptions();
  }
  
  // Only allow GET method
  if (request.method !== 'GET') {
    return new Response(JSON.stringify({
      error: "Method not allowed. Use GET."
    }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...corsHeaders() }
    });
  }
  
  // Route: /check
  if (path === '/check' || url.pathname === '/check') {
    return handleCheck(request, env);
  }
  
  // Route: / - help
  if (path === '' || path === '/') {
    return handleRoot();
  }
  
  // 404 for unknown routes
  return new Response(JSON.stringify({
    error: "Not found. Use /check?id=<machine_id>"
  }), {
    status: 404,
    headers: { 'Content-Type': 'application/json', ...corsHeaders() }
  });
}

export default {
  fetch
};
