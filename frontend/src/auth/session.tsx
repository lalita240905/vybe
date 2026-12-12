import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { User } from "../api/contracts";
import { Empty, errorMessage, Notice } from "../shared/ui";
import { SessionContext, useSession } from "./sessionContext";

const storageKey = "vybe.accessToken";

export function SessionProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(
    () => sessionStorage.getItem(storageKey) ?? "",
  );
  const cache = useQueryClient();
  const identity = useQuery({
    queryKey: ["identity"],
    queryFn: ({ signal }) => api.me(token, signal),
    enabled: !!token,
    retry: false,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  const expired =
    identity.error instanceof ApiError && identity.error.status === 401;

  function signIn(value: string, user: User) {
    cache.removeQueries({ queryKey: ["bookings"] });
    cache.setQueryData(["identity"], user);
    sessionStorage.setItem(storageKey, value);
    setToken(value);
  }
  const signOut = useCallback(() => {
    sessionStorage.removeItem(storageKey);
    setToken("");
    cache.clear();
  }, [cache]);

  return (
    <SessionContext.Provider
      value={{
        token: expired ? "" : token,
        user: token && !expired ? identity.data : undefined,
        pending: !!token && identity.isPending,
        error: token && !expired ? identity.error : null,
        retry: () => void identity.refetch(),
        signIn,
        signOut,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function RequireSession({ admin = false }: { admin?: boolean }) {
  const session = useSession();
  const location = useLocation();
  if (!session.token)
    return (
      <Navigate
        to="/login"
        state={{ from: location.pathname + location.search }}
        replace
      />
    );
  if (session.pending)
    return (
      <main className="wrap page">
        <p role="status">Checking your session…</p>
      </main>
    );
  if (session.error)
    return (
      <main className="wrap page">
        <Notice retry={session.retry}>{errorMessage(session.error)}</Notice>
      </main>
    );
  if (admin && session.user?.role !== "admin")
    return (
      <main className="wrap page">
        <Empty title="Admin access required">
          <a href="/home">Return to your events</a>
        </Empty>
      </main>
    );
  return <Outlet />;
}

export function EndSession() {
  const { signOut } = useSession();
  const navigate = useNavigate();
  useEffect(() => {
    signOut();
    void navigate("/", { replace: true });
  }, [navigate, signOut]);
  return null;
}
