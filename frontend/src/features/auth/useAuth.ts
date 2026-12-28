import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AuthSession, LoginInput, RegisterInput } from "../../types/auth";
import {
  fetchMe,
  loginRequest,
  logoutRequest,
  registerRequest,
} from "../../api/auth";
import { ApiError } from "../../api/client";

export const AUTH_QUERY_KEY = ["auth", "me"] as const;

export function useAuth() {
  const queryClient = useQueryClient();

  const sessionQuery = useQuery<AuthSession | null>({
    queryKey: AUTH_QUERY_KEY,
    queryFn: async ({ signal }) => {
      try {
        return await fetchMe(signal);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const loginMutation = useMutation({
    mutationFn: (input: LoginInput) => loginRequest(input),
    onSuccess: (session) => {
      queryClient.clear();
      queryClient.setQueryData(AUTH_QUERY_KEY, session);
    },
  });

  const registerMutation = useMutation({
    mutationFn: (input: RegisterInput) => registerRequest(input),
    onSuccess: (session) => {
      queryClient.clear();
      queryClient.setQueryData(AUTH_QUERY_KEY, session);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: (allDevices: boolean = false) => logoutRequest(allDevices),
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
    },
  });

  return {
    session: sessionQuery.data ?? null,
    isLoading: sessionQuery.isPending,
    isAuthenticated: Boolean(sessionQuery.data),
    login: loginMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    loginError:
      loginMutation.error instanceof Error ? loginMutation.error.message : null,
    register: registerMutation.mutateAsync,
    isRegistering: registerMutation.isPending,
    registerError:
      registerMutation.error instanceof Error
        ? registerMutation.error.message
        : null,
    logout: logoutMutation.mutateAsync,
    isLoggingOut: logoutMutation.isPending,
    resetErrors: () => {
      loginMutation.reset();
      registerMutation.reset();
    },
  };
}
