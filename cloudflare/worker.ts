import type { VercelRequest, VercelResponse } from "@vercel/node";
import healthHandler from "../api/health";
import systemLogoHandler from "../api/system-logo";
import uploadLogoHandler from "../api/upload-logo";
import authActionHandler from "../api/auth/[action]";
import supabaseProxyHandler from "../api/supabase-proxy/rest/v1/[table]";
import sendLeaveStatusEmailHandler from "../api/send-leave-status-email";
import sendLedgerNotificationEmailHandler from "../api/send-ledger-notification-email";
import sendOtpEmailHandler from "../api/send-otp-email";
import sendPasswordResetEmailHandler from "../api/send-password-reset-email";
import sendPaySlipEmailHandler from "../api/send-pay-slip-email";
import sendTestEmailHandler from "../api/send-test-email";

interface AssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface CloudflareWorkerEnv {
  ASSETS?: AssetsFetcher;
  [key: string]: unknown;
}

type ApiRouteHandler = (req: VercelRequest, res: VercelResponse) => unknown | Promise<unknown>;

function syncEnvToProcess(env: CloudflareWorkerEnv): void {
  if (typeof process === "undefined" || !process.env) return;
  for (const [key, value] of Object.entries(env)) {
    if (typeof value === "string") {
      process.env[key] = value;
    }
  }
}

function buildQueryObject(url: URL, extraParams: Record<string, string> = {}): Record<string, string | string[]> {
  const query: Record<string, string | string[]> = {};
  url.searchParams.forEach((value, key) => {
    const existing = query[key];
    if (existing === undefined) {
      query[key] = value;
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      query[key] = [existing, value];
    }
  });
  for (const [k, v] of Object.entries(extraParams)) {
    query[k] = v;
  }
  return query;
}

async function runVercelStyleHandler(
  handler: ApiRouteHandler,
  request: Request,
  url: URL,
  extraQuery: Record<string, string> = {}
): Promise<Response> {
  const headersObj: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headersObj[key.toLowerCase()] = value;
  });
  if (!headersObj.host) {
    headersObj.host = url.host;
  }

  let parsedBody: unknown = undefined;
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const rawText = await request.text();
    if (rawText) {
      const contentType = headersObj["content-type"] || "";
      if (contentType.includes("application/json")) {
        try {
          parsedBody = JSON.parse(rawText);
        } catch {
          parsedBody = rawText;
        }
      } else {
        parsedBody = rawText;
      }
    }
  }

  const reqLike = {
    method,
    url: `${url.pathname}${url.search}`,
    headers: headersObj,
    query: buildQueryObject(url, extraQuery),
    body: parsedBody,
    readableEnded: true,
    socket: { remoteAddress: headersObj["cf-connecting-ip"] || headersObj["x-forwarded-for"] || "unknown" },
  } as unknown as VercelRequest;

  let statusCode = 200;
  const headerStore = new Map<string, string | string[]>();
  let responseBody: BodyInit | null = null;
  let ended = false;

  const setHeader = (name: string, value: number | string | readonly string[]) => {
    const lower = name.toLowerCase();
    if (Array.isArray(value)) {
      headerStore.set(lower, value.map(String));
    } else {
      headerStore.set(lower, String(value));
    }
    return resLike;
  };

  const getHeader = (name: string) => headerStore.get(name.toLowerCase());

  const resLike = {
    status(code: number) {
      statusCode = code;
      return resLike;
    },
    setHeader,
    getHeader,
    header: setHeader,
    json(payload: unknown) {
      if (!headerStore.has("content-type")) {
        headerStore.set("content-type", "application/json; charset=utf-8");
      }
      responseBody = JSON.stringify(payload);
      ended = true;
      return resLike;
    },
    send(payload: unknown) {
      if (payload === undefined || payload === null) {
        responseBody = null;
      } else if (typeof payload === "string" || payload instanceof Uint8Array || payload instanceof ArrayBuffer) {
        responseBody = payload as BodyInit;
      } else {
        if (!headerStore.has("content-type")) {
          headerStore.set("content-type", "application/json; charset=utf-8");
        }
        responseBody = JSON.stringify(payload);
      }
      ended = true;
      return resLike;
    },
    end(payload?: unknown) {
      if (payload !== undefined && payload !== null && responseBody === null) {
        responseBody = typeof payload === "string" ? payload : String(payload);
      }
      ended = true;
      return resLike;
    },
  } as unknown as VercelResponse;

  await handler(reqLike, resLike);

  const outHeaders = new Headers();
  for (const [key, val] of headerStore.entries()) {
    if (Array.isArray(val)) {
      for (const item of val) {
        outHeaders.append(key, item);
      }
    } else {
      outHeaders.set(key, val);
    }
  }

  const body = method === "HEAD" || statusCode === 204 || statusCode === 304 ? null : ended ? responseBody : null;
  return new Response(body, { status: statusCode, headers: outHeaders });
}

const STATIC_API_ROUTES: Record<string, ApiRouteHandler> = {
  "/api/health": healthHandler,
  "/api/system-logo": systemLogoHandler,
  "/api/upload-logo": uploadLogoHandler,
  "/api/send-leave-status-email": sendLeaveStatusEmailHandler,
  "/api/send-ledger-notification-email": sendLedgerNotificationEmailHandler,
  "/api/send-otp-email": sendOtpEmailHandler,
  "/api/send-password-reset-email": sendPasswordResetEmailHandler,
  "/api/send-pay-slip-email": sendPaySlipEmailHandler,
  "/api/send-test-email": sendTestEmailHandler,
};

export default {
  async fetch(request: Request, env: CloudflareWorkerEnv): Promise<Response> {
    syncEnvToProcess(env);
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, "") || "/";

    if (pathname.startsWith("/api/")) {
      const staticHandler = STATIC_API_ROUTES[pathname];
      if (staticHandler) {
        return runVercelStyleHandler(staticHandler, request, url);
      }

      if (pathname.startsWith("/api/auth/")) {
        const action = pathname.slice("/api/auth/".length);
        if (action && !action.includes("/")) {
          return runVercelStyleHandler(authActionHandler, request, url, { action });
        }
      }

      if (pathname.startsWith("/api/supabase-proxy/rest/v1/")) {
        const table = pathname.slice("/api/supabase-proxy/rest/v1/".length);
        if (table && !table.includes("/")) {
          return runVercelStyleHandler(supabaseProxyHandler, request, url, { table });
        }
      }

      return new Response(JSON.stringify({ success: false, message: "API endpoint not found." }), {
        status: 404,
        headers: { "content-type": "application/json; charset=utf-8" },
      });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not Found", { status: 404 });
  },
};
