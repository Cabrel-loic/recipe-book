"use client";

import Link from "next/link";

import { useAuth } from "@/lib/auth/auth-context";
import { LogoutButton } from "@/components/logout-button";

export function SiteHeader() {
  const { status, user, error } = useAuth();

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" href="/" aria-label="Recipe Book home">
          <span className="brand-mark" aria-hidden="true">
            R
          </span>
          <span>Recipe Book</span>
        </Link>
        <nav className="header-actions" aria-label="Main navigation">
          {status === "loading" ? (
            <span className="header-loading" aria-label="Checking session" />
          ) : status === "authenticated" && user ? (
            <>
              <span className="header-user">{user.name || user.email}</span>
              <LogoutButton />
            </>
          ) : (
            <>
              <Link className="button button-ghost header-link" href="/login">
                Log in
              </Link>
              <Link className="button button-primary header-link" href="/signup">
                Create account
              </Link>
            </>
          )}
        </nav>
      </div>
      {status === "error" && error ? (
        <p className="header-session-error" role="status">
          {error}
        </p>
      ) : null}
    </header>
  );
}
