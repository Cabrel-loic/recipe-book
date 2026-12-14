"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { useAuth } from "@/lib/auth/auth-context";
import { getErrorMessageForUser } from "@/lib/api/client";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/input-field";
import { useToast } from "@/components/ui/toast-manager";

export default function LoginPage() {
  const router = useRouter();
  const toast = useToast();
  const { signIn, status } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === "authenticated") router.replace("/");
  }, [router, status]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signIn({ email, password });
      toast.show({
        title: "Welcome back",
        message: "You are signed in to your recipe book.",
        type: "success",
      });
      router.replace("/");
    } catch (requestError) {
      setError(getErrorMessageForUser(requestError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-layout">
      <div className="auth-intro">
        <div className="auth-ornament" aria-hidden="true">
          R
        </div>
        <p className="eyebrow">
          <span className="eyebrow-dot" />
          GOOD TO HAVE YOU BACK
        </p>
        <h1>
          Your kitchen
          <br />
          <em>is waiting.</em>
        </h1>
        <p>
          Sign in to pick up where you left off and find something lovely to
          make.
        </p>
      </div>

      <div className="auth-card">
        <div className="auth-card-heading">
          <h2>Welcome back</h2>
          <p>Enter your email and password to sign in.</p>
        </div>
        {error ? (
          <div className="auth-notice">
            <AlertBanner message={error} type="error" />
          </div>
        ) : null}
        <form className="auth-form" onSubmit={submit}>
          <InputField
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <InputField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <Button
            type="submit"
            className="auth-submit"
            busy={busy}
            disabled={status === "loading"}
          >
            Sign in
            <span aria-hidden="true">→</span>
          </Button>
        </form>
        <p className="auth-switch">
          New to Recipe Book? <Link href="/signup">Create an account</Link>
        </p>
      </div>
    </section>
  );
}
