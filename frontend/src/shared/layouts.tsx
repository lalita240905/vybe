import {
  CalendarDays,
  ChevronDown,
  LogOut,
  Settings,
  Ticket,
} from "lucide-react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useSession } from "../auth/sessionContext";
import { Wordmark } from "./ui";

export function AppLayout() {
  const { user } = useSession();
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="app-header">
        <div className="wrap app-nav">
          <Wordmark />
          <nav aria-label="Account navigation">
            <NavLink to={user ? "/home" : "/#discover"}>
              <CalendarDays size={17} /> Discover
            </NavLink>
            {user && (
              <NavLink to="/my-bookings">
                <Ticket size={17} /> My bookings
              </NavLink>
            )}
            {user?.role === "admin" && (
              <NavLink to="/admin">
                <Settings size={17} /> Admin
              </NavLink>
            )}
          </nav>
          {user ? (
            <details className="account">
              <summary>
                <span className="avatar">{user.email[0].toUpperCase()}</span>
                <span className="account-label">Account</span>
                <ChevronDown size={16} />
              </summary>
              <div>
                <span>{user.email}</span>
                <Link className="logout-link" to="/logout">
                  <LogOut size={16} /> Log out
                </Link>
              </div>
            </details>
          ) : (
            <Link className="button primary small" to="/login">
              Log in
            </Link>
          )}
        </div>
      </header>
      <div id="main" tabIndex={-1}>
        <Outlet />
      </div>
    </>
  );
}

export function AdminLayout() {
  return (
    <div className="admin-layout">
      <Outlet />
    </div>
  );
}
