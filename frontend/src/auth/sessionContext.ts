import { createContext, useContext } from "react";
import type { User } from "../api/contracts";
type Session = {
  token: string;
  user: User | undefined;
  error: Error | null;
  pending: boolean;
  retry: () => void;
  signIn: (token: string, user: User) => void;
  signOut: () => void;
};
export const SessionContext = createContext<Session | null>(null);
export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("Missing session provider");
  return value;
}
