import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import type { Credentials } from "../api/contracts";
import { photo } from "../shared/media";
import { errorMessage, Notice, Wordmark } from "../shared/ui";
import { useSession } from "./sessionContext";

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const registration = mode === "register";
  const [visible, setVisible] = useState(false);
  const { signIn, user, error, signOut } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const category = new URLSearchParams(location.search).get("category");
  const from: unknown = location.state?.from;
  const destination =
    typeof from === "string" &&
    /^\/(events\/[^/]+|home|my-bookings)(\?|$)/.test(from)
      ? from
      : category
        ? "/home?category=" + encodeURIComponent(category)
        : "/home";
  const mutation = useMutation({
    mutationFn: async (credentials: Credentials) => {
      if (registration) {
        await api.register(credentials);
        return null;
      }
      const { access_token: token } = await api.login(credentials);
      return { token, user: await api.me(token) };
    },
    onSuccess: (result) => {
      if (!result)
        navigate("/login" + location.search, {
          state: { registered: true, from },
          replace: true,
        });
      else {
        signIn(result.token, result.user);
        navigate(result.user.role === "admin" ? "/admin" : destination, {
          replace: true,
        });
      }
    },
  });
  if (user && !error)
    return (
      <Navigate to={user.role === "admin" ? "/admin" : destination} replace />
    );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    const fields = new FormData(event.currentTarget);
    mutation.mutate({
      email: String(fields.get("email")).trim(),
      password: String(fields.get("password")),
    });
  }

  return (
    <main className="auth-layout">
      <div className="auth-form-side">
        <div className="auth-top">
          <Wordmark />
          <Link to="/" className="quiet-link">
            <ArrowLeft size={16} /> Back to VYBE
          </Link>
        </div>
        <div className="auth-form">
          <p className="eyebrow">
            <span aria-hidden="true">✦</span>{" "}
            {registration ? "LET’S GET OUT THERE" : "GOOD TO SEE YOU"}
          </p>
          <h1>{registration ? "Join VYBE." : "Welcome back."}</h1>
          <p>
            {registration
              ? "Make a little more room for real life."
              : "Your next great night out is waiting."}
          </p>
          {location.state?.registered && (
            <p role="status" className="success">
              Account created. Log in to get started.
            </p>
          )}
          {error && (
            <Notice retry={signOut}>
              Your previous session could not be restored.
            </Notice>
          )}
          {mutation.isError && <Notice>{errorMessage(mutation.error)}</Notice>}
          <form onSubmit={submit} className="form-stack">
            <label>
              Email address
              <input
                name="email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                maxLength={254}
                required
              />
            </label>
            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="password-wrap">
                <input
                  id="password"
                  name="password"
                  type={visible ? "text" : "password"}
                  autoComplete={
                    registration ? "new-password" : "current-password"
                  }
                  minLength={registration ? 12 : 1}
                  maxLength={128}
                  aria-describedby={registration ? "password-note" : undefined}
                  required
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  aria-pressed={visible}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
              {registration && (
                <small id="password-note">Use at least 12 characters.</small>
              )}
            </div>
            <button className="button primary" disabled={mutation.isPending}>
              {mutation.isPending
                ? "Please wait…"
                : registration
                  ? "Create account"
                  : "Log in"}{" "}
              <ArrowRight size={18} />
            </button>
          </form>
          <p className="auth-switch">
            {registration ? "Already have an account?" : "New to VYBE?"}{" "}
            <Link
              to={(registration ? "/login" : "/register") + location.search}
              state={{ from }}
            >
              {registration ? "Log in" : "Create an account"}
            </Link>
          </p>
        </div>
      </div>
      <aside className="auth-photo" aria-label="Live events">
        <img
          src={photo("crowd")}
          alt="Festival-goers with their hands in the air"
        />
        <div className="auth-photo-message">
          <span aria-hidden="true">✳</span>
          <p>
            Find your crowd.
            <br />
            <em>Feel the VYBE.</em>
          </p>
        </div>
      </aside>
    </main>
  );
}
