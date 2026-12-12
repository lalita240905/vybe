import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Link, Route, Routes } from "react-router-dom";
import { AdminPage } from "./admin/AdminPage";
import { AuthPage } from "./auth/AuthPage";
import { EndSession, RequireSession, SessionProvider } from "./auth/session";
import { BookingsPage } from "./bookings/BookingsPage";
import { DiscoverPage } from "./events/DiscoverPage";
import { EventPage } from "./events/EventPage";
import { LandingPage } from "./public/LandingPage";
import { AdminLayout, AppLayout } from "./shared/layouts";
import { Empty } from "./shared/ui";

export default function App() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: 20_000 } },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/logout" element={<EndSession />} />
          <Route
            path="/login"
            element={<AuthPage mode="login" key="login" />}
          />
          <Route
            path="/register"
            element={<AuthPage mode="register" key="register" />}
          />
          <Route element={<AppLayout />}>
            <Route path="/events/:id" element={<EventPage />} />
            <Route element={<RequireSession />}>
              <Route path="/home" element={<DiscoverPage />} />
              <Route path="/my-bookings" element={<BookingsPage />} />
            </Route>
            <Route element={<RequireSession admin />}>
              <Route element={<AdminLayout />}>
                <Route path="/admin" element={<AdminPage />} />
              </Route>
            </Route>
          </Route>
          <Route
            path="*"
            element={
              <main className="wrap page">
                <Empty title="This page wandered off.">
                  <Link to="/" className="button primary">
                    Back to VYBE
                  </Link>
                </Empty>
              </main>
            }
          />
        </Routes>
      </SessionProvider>
    </QueryClientProvider>
  );
}
