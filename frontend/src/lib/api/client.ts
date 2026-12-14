export type AuthUser = {
  id: number;
  email: string;
  name: string;
};

export type Credentials = {
  email: string;
  password: string;
};

export type Registration = Credentials & {
  name: string;
};

export type VerificationPending = {
  email: string;
  detail: string;
};

type ErrorPayload = Record<string, unknown> | string | null;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

let csrfToken: string | null = null;
let csrfTokenPromise: Promise<string> | null = null;

async function readResponse(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return null;
  }

  try {
    return await response.json();
  } catch {
    return null;
  }
}

function getErrorMessage(payload: ErrorPayload, fallback: string): string {
  if (typeof payload === "string") {
    return payload;
  }

  if (!payload || typeof payload !== "object") {
    return fallback;
  }

  if (typeof payload.detail === "string") {
    return payload.detail;
  }

  for (const [field, value] of Object.entries(payload)) {
    if (Array.isArray(value) && typeof value[0] === "string") {
      return field === "non_field_errors" ? value[0] : `${field}: ${value[0]}`;
    }
  }

  return fallback;
}

async function getCsrfToken(): Promise<string> {
  if (csrfToken) {
    return csrfToken;
  }
  if (csrfTokenPromise) {
    return csrfTokenPromise;
  }

  csrfTokenPromise = (async () => {
    const response = await fetch("/api/auth/csrf/", {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    const payload = (await readResponse(response)) as
      | { csrf_token?: unknown }
      | null;
    if (!response.ok || typeof payload?.csrf_token !== "string") {
      throw new ApiError(
        getErrorMessage(payload, "Could not prepare a secure request."),
        response.status,
      );
    }
    csrfToken = payload.csrf_token;
    return csrfToken;
  })().finally(() => {
    csrfTokenPromise = null;
  });

  return csrfTokenPromise;
}

async function request<T>(
  path: string,
  options: {
    method?: "GET" | "POST";
    body?: unknown;
    csrf?: boolean;
  } = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const headers = new Headers({ Accept: "application/json" });
  let body: string | undefined;
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }
  if (options.csrf) {
    headers.set("X-CSRFToken", await getCsrfToken());
  }

  const response = await fetch(path, {
    method,
    body,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  });
  const payload = await readResponse(response);
  if (!response.ok) {
    throw new ApiError(
      getErrorMessage(
        payload as ErrorPayload,
        "The request could not be completed. Please try again.",
      ),
      response.status,
    );
  }
  return payload as T;
}

export const authApi = {
  async getSession(): Promise<AuthUser | null> {
    try {
      return await request<AuthUser>("/api/auth/session/");
    } catch (error) {
      if (error instanceof ApiError && [401, 403].includes(error.status)) {
        return null;
      }
      throw error;
    }
  },

  async login(credentials: Credentials): Promise<AuthUser> {
    const user = await request<AuthUser>("/api/auth/login/", {
      method: "POST",
      body: credentials,
      csrf: true,
    });
    csrfToken = null;
    return user;
  },

  register(data: Registration): Promise<VerificationPending> {
    return request<VerificationPending>("/api/auth/register/", {
      method: "POST",
      body: data,
      csrf: true,
    });
  },

  async verifyEmail(email: string, code: string): Promise<AuthUser> {
    const user = await request<AuthUser>("/api/auth/verify-email/", {
      method: "POST",
      body: { email, code },
      csrf: true,
    });
    csrfToken = null;
    return user;
  },

  resendVerification(email: string): Promise<VerificationPending> {
    return request<VerificationPending>("/api/auth/resend-verification/", {
      method: "POST",
      body: { email },
      csrf: true,
    });
  },

  async logout(): Promise<void> {
    await request<null>("/api/auth/logout/", {
      method: "POST",
      csrf: true,
    });
    csrfToken = null;
  },
};

export function getErrorMessageForUser(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof TypeError) {
    return "Could not reach the server. Check your connection and try again.";
  }
  return "Something went wrong. Please try again.";
}
