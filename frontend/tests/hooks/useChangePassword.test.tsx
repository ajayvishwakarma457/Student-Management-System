import type {
  AxiosAdapter,
  CreateAxiosDefaults,
  InternalAxiosRequestConfig,
  AxiosResponse,
} from "axios";
import { AxiosError } from "axios";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

const { transport, config } = vi.hoisted(() => ({
  transport: vi.fn<AxiosAdapter>(),
  config: {
    ENABLE_MOCK_AUTH: false,
    ENABLE_DEBUG: false,
    IS_DEVELOPMENT: true,
    API_BASE_URL: "http://127.0.0.1:5000/api/v1",
    API_TIMEOUT: 1000,
  },
}));

vi.mock("axios", async (importOriginal) => {
  const actual = await importOriginal<typeof import("axios")>();
  // Keep the actual Axios request/response interceptor implementation.
  // Override the adapter only for clients created by this test module,
  // rather than modifying global Axios defaults.
  const axios = new Proxy(actual.default, {
    get(target, key, receiver) {
      if (key === "create") {
        return (options?: CreateAxiosDefaults) =>
          target.create({ ...options, adapter: transport });
      }
      return Reflect.get(target, key, receiver);
    },
  });

  return { ...actual, default: axios };
});
vi.mock("../../src/config/env", () => ({ env: config }));

import { useChangePassword } from "../../src/hooks/useChangePassword";
import { useLogout } from "../../src/hooks/useLogout";
import { apiClient } from "../../src/lib/axios";
import { queryClient } from "../../src/lib/query-client";
import { authApiService } from "../../src/services/auth.service";
import { tokenRefreshService } from "../../src/services/token-refresh.service";
import { tokenService } from "../../src/services/token.service";
import { useAuthStore } from "../../src/stores/auth.store";

const passwords = {
  currentPassword: "fixture-old",
  newPassword: "fixture-new-123456",
};
const success = {
  success: true,
  message: "Password changed successfully. Please log in again.",
};

async function signIn(id = "user-1") {
  await useAuthStore.getState().setSession({
    user: { id, name: "Sample", email: "sample@example.test", role: "ADMIN" },
    expiresAt: Date.now() + 60_000,
    tokens: { accessToken: `access-${id}`, refreshToken: `refresh-${id}` },
  });
}

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

function response(
  request: InternalAxiosRequestConfig,
  data: unknown = success,
  status = 200,
): AxiosResponse {
  return {
    config: request,
    data,
    status,
    statusText: String(status),
    headers: {},
  };
}

function rejectHttp(
  request: InternalAxiosRequestConfig,
  status: number,
): never {
  throw new AxiosError(
    "fixture error",
    undefined,
    request,
    undefined,
    response(
      request,
      {
        message: passwords.newPassword,
        errors: [{ field: "password", message: passwords.currentPassword }],
      },
      status,
    ),
  );
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { resolve, promise };
}

beforeEach(async () => {
  transport.mockReset();
  transport.mockImplementation(async (request: InternalAxiosRequestConfig) =>
    response(request),
  );
  config.ENABLE_MOCK_AUTH = false;
  await signIn();
});

afterEach(async () => {
  await useAuthStore.getState().reset();
  config.ENABLE_MOCK_AUTH = false;
});

describe("useChangePassword (mock Axios transport, real auth state)", () => {
  it("posts the exact payload, uses the current access token, clears tokens and query cache without calling logout API", async () => {
    queryClient.setQueryData(["private"], { id: 1 });
    const { result } = renderHook(useChangePassword, { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(passwords)).resolves.toEqual(
        success,
      );
    });
    expect(transport).toHaveBeenCalledTimes(1);
    const request = transport.mock.calls[0][0];
    expect(request.url).toBe("/auth/change-password");
    expect(request.method).toBe("post");
    expect(JSON.parse(request.data)).toEqual(passwords);
    expect(request.headers.get("Authorization")).toBe("Bearer access-user-1");
    expect(tokenService.hasTokens()).toBe(false);
    expect(useAuthStore.getState()).toMatchObject({
      status: "unauthenticated",
      user: null,
      sessionEndReason: null,
    });
    expect(queryClient.getQueryData(["private"])).toBeUndefined();
  });

  it.each([
    [400, "VALIDATION_ERROR"],
    [401, "UNAUTHORIZED"],
    [403, "FORBIDDEN"],
    [404, "UNKNOWN_ERROR"],
    [409, "CONFLICT"],
    [422, "VALIDATION_ERROR"],
    [429, "RATE_LIMIT"],
    [500, "SERVER_ERROR"],
    [503, "SERVER_ERROR"],
  ] as const)(
    "sanitizes HTTP %s as %s without retrying or refreshing",
    async (status, code) => {
      transport.mockImplementation(
        async (request: InternalAxiosRequestConfig) =>
          rejectHttp(request, status),
      );
      const refresh = vi.spyOn(tokenRefreshService, "refresh");
      const { result } = renderHook(useChangePassword, { wrapper });
      const id = tokenService.getSessionId();
      await act(async () => {
        await expect(
          result.current.mutateAsync(passwords),
        ).rejects.toMatchObject({ code, statusCode: status, errors: [] });
      });
      await waitFor(() => expect(result.current.error).not.toBeNull());
      expect(JSON.stringify(result.current.error)).not.toContain(
        passwords.currentPassword,
      );
      expect(result.current.error?.message).not.toContain(
        passwords.newPassword,
      );
      expect(result.current.error?.message).not.toContain(
        passwords.currentPassword,
      );
      expect(result.current.error).not.toHaveProperty("cause");
      expect(result.current.error).not.toHaveProperty("response");
      expect(result.current.error).not.toHaveProperty("config");
      expect(transport).toHaveBeenCalledTimes(1);
      expect(refresh).not.toHaveBeenCalled();
      expect(tokenService.getSessionId()).toBe(id);
      expect(tokenService.hasTokens()).toBe(true);
    },
  );

  it("does not retry a timed out request and reports ambiguous outcome safely", async () => {
    transport.mockImplementation(
      async (request: InternalAxiosRequestConfig) => {
        throw new AxiosError("fixture timeout", "ECONNABORTED", request);
      },
    );
    const { result } = renderHook(useChangePassword, { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(passwords)).rejects.toMatchObject(
        { code: "TIMEOUT" },
      );
    });
    await waitFor(() =>
      expect(result.current.error?.message).toContain(
        "Sign in again to verify",
      ),
    );
    expect(transport).toHaveBeenCalledTimes(1);
    expect(tokenService.hasTokens()).toBe(true);
  });

  it("keeps passwords out of the mutation cache and rejects duplicate submissions across hooks", async () => {
    const gate = deferred();
    transport.mockImplementation(
      async (request: InternalAxiosRequestConfig) => {
        await gate.promise;
        return response(request);
      },
    );
    const { result } = renderHook(
      function usePasswordPair() {
        return [useChangePassword(), useChangePassword()] as const;
      },
      { wrapper },
    );
    let pending!: Promise<unknown>;
    act(() => {
      pending = result.current[0].mutateAsync(passwords);
    });
    await waitFor(() => expect(transport).toHaveBeenCalledTimes(1));
    const mutations = queryClient.getMutationCache().getAll();
    expect(mutations).toHaveLength(1);
    expect(mutations[0].state.variables).toEqual({
      id: expect.any(Number),
      sessionId: expect.any(Number),
    });
    expect(JSON.stringify(mutations[0].state)).not.toContain(
      passwords.newPassword,
    );
    expect(JSON.stringify(mutations[0].state)).not.toContain(
      passwords.currentPassword,
    );
    await expect(
      result.current[1].mutateAsync(passwords),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(tokenRefreshService.refresh()).rejects.toMatchObject({
      reason: "TEMPORARY_FAILURE",
    });
    await act(async () => {
      gate.resolve();
      await pending;
    });
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it("does not send any password when unauthenticated", async () => {
    await useAuthStore.getState().reset();
    const { result } = renderHook(useChangePassword, { wrapper });
    await expect(result.current.mutateAsync(passwords)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(transport).not.toHaveBeenCalled();
  });

  it("does not send any password in mock mode", async () => {
    config.ENABLE_MOCK_AUTH = true;
    await signIn();
    const { result } = renderHook(useChangePassword, { wrapper });
    await expect(result.current.mutateAsync(passwords)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(transport).not.toHaveBeenCalled();
  });

  it("waits for an already-running refresh and uses rotated access token for the password change", async () => {
    const gate = deferred();
    transport.mockImplementation(
      async (request: InternalAxiosRequestConfig) => {
        if (request.url === "/auth/refresh") {
          await gate.promise;
          return response(request, {
            success: true,
            data: {
              accessToken: "rotated-access",
              refreshToken: "rotated-refresh",
            },
          });
        }
        return response(request);
      },
    );
    const refresh = tokenRefreshService.refresh();
    await waitFor(() => expect(transport).toHaveBeenCalledTimes(1));
    const { result } = renderHook(useChangePassword, { wrapper });
    let pending!: Promise<unknown>;
    act(() => {
      pending = result.current.mutateAsync(passwords);
    });
    await waitFor(() => expect(result.current.isPending).toBe(true));
    expect(transport).toHaveBeenCalledTimes(1);
    await act(async () => {
      gate.resolve();
      await refresh;
      await pending;
    });
    expect(transport).toHaveBeenCalledTimes(2);
    expect(transport.mock.calls[1][0].headers.get("Authorization")).toBe(
      "Bearer rotated-access",
    );
    expect(tokenService.hasTokens()).toBe(false);
  });

  it("leaves a newer login intact when password response arrives late", async () => {
    const gate = deferred();
    transport.mockImplementation(
      async (request: InternalAxiosRequestConfig) => {
        await gate.promise;
        return response(request);
      },
    );
    const { result } = renderHook(useChangePassword, { wrapper });
    let pending!: Promise<unknown>;
    act(() => {
      pending = result.current.mutateAsync(passwords);
    });
    const rejected = expect(pending).rejects.toBeDefined();
    await waitFor(() => expect(transport).toHaveBeenCalledTimes(1));
    await act(async () => {
      await signIn("user-2");
    });
    queryClient.setQueryData(["new-private"], "new data");
    await act(async () => {
      gate.resolve();
      await rejected;
    });
    expect(tokenService.getAccessToken()).toBe("access-user-2");
    expect(useAuthStore.getState().user?.id).toBe("user-2");
    expect(queryClient.getQueryData(["new-private"])).toBe("new data");
  });

  it("rejects a service request queued for an old session before transport", async () => {
    const oldId = tokenService.getSessionId();
    const request = authApiService.changePassword(passwords, oldId);
    const rejected = expect(request).rejects.toMatchObject({
      code: "CANCELLED",
    });
    await signIn("user-2");
    await rejected;
    expect(transport).not.toHaveBeenCalled();
  });

  it("rejects the password change when logout has already started and preserves logout lock", async () => {
    const gate = deferred();
    transport.mockImplementation(
      async (request: InternalAxiosRequestConfig) => {
        if (request.url === "/auth/logout") await gate.promise;
        return response(request);
      },
    );
    const { result } = renderHook(
      function useAuthOperations() {
        return { logout: useLogout(), change: useChangePassword() };
      },
      { wrapper },
    );
    let logout!: Promise<unknown>;
    act(() => {
      logout = result.current.logout.mutateAsync();
    });
    await waitFor(() => expect(transport).toHaveBeenCalledTimes(1));
    await act(async () => {
      await expect(
        result.current.change.mutateAsync(passwords),
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });
    await expect(tokenRefreshService.refresh()).rejects.toMatchObject({
      reason: "TEMPORARY_FAILURE",
    });
    await act(async () => {
      gate.resolve();
      await logout;
    });
    expect(transport).toHaveBeenCalledTimes(1);
    expect(tokenService.hasTokens()).toBe(false);
  });

  it("releases refresh lock after failed password submission", async () => {
    transport.mockImplementation(
      async (request: InternalAxiosRequestConfig) => {
        if (request.url === "/auth/change-password") rejectHttp(request, 400);
        return response(request, {
          success: true,
          data: { accessToken: "fresh", refreshToken: "rotated" },
        });
      },
    );
    const { result } = renderHook(useChangePassword, { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(passwords)).rejects.toBeDefined();
    });
    await expect(tokenRefreshService.refresh()).resolves.toBe("fresh");
    expect(tokenService.getAccessToken()).toBe("fresh");
  });

  it("does not send a password if a pending refresh invalidates its session", async () => {
    const gate = deferred();
    transport.mockImplementation(
      async (request: InternalAxiosRequestConfig) => {
        if (request.url === "/auth/refresh") {
          await gate.promise;
          rejectHttp(request, 401);
        }
        return response(request);
      },
    );
    const refresh = tokenRefreshService.refresh();
    const refreshRejected = expect(refresh).rejects.toMatchObject({
      reason: "INVALID_SESSION",
    });
    const { result } = renderHook(useChangePassword, { wrapper });
    let pending!: Promise<unknown>;
    act(() => {
      pending = result.current.mutateAsync(passwords);
    });
    const passwordRejected = expect(pending).rejects.toMatchObject({
      code: "CANCELLED",
    });
    await waitFor(() => expect(result.current.isPending).toBe(true));
    await act(async () => {
      gate.resolve();
      await refreshRejected;
      await passwordRejected;
    });
    expect(transport).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().status).toBe("unauthenticated");
    expect(tokenService.hasTokens()).toBe(false);
  });

  it("does not release an overlapping logout lock when a password change fails", async () => {
    const changeGate = deferred();
    const logoutGate = deferred();
    transport.mockImplementation(
      async (request: InternalAxiosRequestConfig) => {
        if (request.url === "/auth/change-password") {
          await changeGate.promise;
          rejectHttp(request, 400);
        }
        await logoutGate.promise;
        return response(request);
      },
    );
    const { result } = renderHook(
      function useAuthOperations() {
        return { logout: useLogout(), change: useChangePassword() };
      },
      { wrapper },
    );
    let change!: Promise<unknown>;
    let logout!: Promise<unknown>;
    act(() => {
      change = result.current.change.mutateAsync(passwords);
    });
    const changeRejected = expect(change).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    await waitFor(() => expect(transport).toHaveBeenCalledTimes(1));
    act(() => {
      logout = result.current.logout.mutateAsync();
    });
    await waitFor(() => expect(transport).toHaveBeenCalledTimes(2));
    await act(async () => {
      changeGate.resolve();
      await changeRejected;
    });
    await expect(tokenRefreshService.refresh()).rejects.toMatchObject({
      reason: "TEMPORARY_FAILURE",
    });
    await act(async () => {
      logoutGate.resolve();
      await logout;
    });
    expect(transport).toHaveBeenCalledTimes(2);
    expect(tokenService.hasTokens()).toBe(false);
  });

  it("never exposes server-controlled success text through mutation data", async () => {
    transport.mockImplementation(async (request) =>
      response(request, {
        success: true,
        message: passwords.newPassword,
        extra: passwords.currentPassword,
      }),
    );
    const { result } = renderHook(useChangePassword, { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(passwords)).resolves.toEqual(
        success,
      );
    });
    await waitFor(() => expect(result.current.data).toEqual(success));
    expect(JSON.stringify(result.current.data)).not.toContain(
      passwords.newPassword,
    );
    expect(JSON.stringify(result.current.data)).not.toContain(
      passwords.currentPassword,
    );
    expect(tokenService.hasTokens()).toBe(false);
  });

  it.each([null, {}, { success: false }])(
    "does not sign out if a 2xx response does not confirm success (%j)",
    async (body) => {
      transport.mockImplementation(async (request) => response(request, body));
      const { result } = renderHook(useChangePassword, { wrapper });
      await act(async () => {
        await expect(
          result.current.mutateAsync(passwords),
        ).rejects.toMatchObject({ code: "UNKNOWN_ERROR" });
      });
      expect(tokenService.getAccessToken()).toBe("access-user-1");
      expect(useAuthStore.getState().status).toBe("authenticated");
      expect(transport).toHaveBeenCalledTimes(1);
    },
  );

  it("does not retry a network failure, preserves session, and avoids leaking request data", async () => {
    transport.mockImplementation(async (request) => {
      throw new AxiosError("fixture network error", "ERR_NETWORK", request);
    });
    const { result } = renderHook(useChangePassword, { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(passwords)).rejects.toMatchObject(
        { code: "NETWORK_ERROR", statusCode: null, errors: [] },
      );
    });
    await waitFor(() =>
      expect(result.current.error?.message).toContain(
        "Sign in again to verify",
      ),
    );
    expect(result.current.error).not.toHaveProperty("config");
    expect(transport).toHaveBeenCalledTimes(1);
    expect(tokenService.hasTokens()).toBe(true);
  });

  it("clears mutation error on reset and permits an explicit corrected-password submission", async () => {
    transport.mockImplementationOnce(async (request) =>
      rejectHttp(request, 400),
    );
    const { result } = renderHook(useChangePassword, { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(passwords)).rejects.toMatchObject(
        { code: "VALIDATION_ERROR" },
      );
    });
    await waitFor(() =>
      expect(result.current.error).toMatchObject({ code: "VALIDATION_ERROR" }),
    );
    expect(result.current.isPending).toBe(false);
    act(() => result.current.reset());
    await waitFor(() => expect(result.current.error).toBeNull());
    const corrected = { ...passwords, currentPassword: "fixture-corrected" };
    await act(async () => {
      await expect(result.current.mutateAsync(corrected)).resolves.toEqual(
        success,
      );
    });
    expect(transport).toHaveBeenCalledTimes(2);
    expect(JSON.parse(transport.mock.calls[1][0].data)).toEqual(corrected);
    expect(useAuthStore.getState().status).toBe("unauthenticated");
  });

  it("does not submit queued passwords using a new login", async () => {
    const { result } = renderHook(useChangePassword, { wrapper });
    let request!: Promise<unknown>;
    act(() => {
      request = result.current.mutateAsync(passwords);
    });
    const rejected = expect(request).rejects.toMatchObject({
      code: "CANCELLED",
    });
    await act(async () => {
      await signIn("user-2");
      await rejected;
    });
    expect(transport).not.toHaveBeenCalled();
    expect(tokenService.getAccessToken()).toBe("access-user-2");
    expect(useAuthStore.getState().user?.id).toBe("user-2");
  });

  it("does not replay a password request when called directly via API client", async () => {
    transport.mockImplementation(async (request: InternalAxiosRequestConfig) =>
      rejectHttp(request, 401),
    );
    await expect(
      apiClient.post("/auth/change-password", passwords),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(transport).toHaveBeenCalledTimes(1);
  });
});
