"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import {
  authApi,
  getErrorMessageForUser,
  type VerificationPending,
} from "@/lib/api/client";
import { useAuth } from "@/lib/auth/auth-context";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/input-field";
import { useToast } from "@/components/ui/toast-manager";

type SignupStep = "details" | "verification";

export default function SignupPage() {
  const router = useRouter();
  const toast = useToast();
  const { status, verifyEmail } = useAuth();
  const [step, setStep] = useState<SignupStep>("details");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState<VerificationPending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);

  useEffect(() => {
    if (status === "authenticated") router.replace("/");
  }, [router, status]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setTimeout(
      () => setResendSeconds((current) => Math.max(0, current - 1)),
      1000,
    );
    return () => clearTimeout(timer);
  }, [resendSeconds]);

  const submitRegistration = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (password !== passwordConfirmation) {
      setError("Those passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const response = await authApi.register({ email, name, password });
      setNotice(response);
      setStep("verification");
      setResendSeconds(60);
    } catch (requestError) {
      setError(getErrorMessageForUser(requestError));
    } finally {
      setBusy(false);
    }
  };

  const submitVerification = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await verifyEmail(email, code);
      toast.show({
        title: "Email verified",
        message: "Your account is ready. Welcome to Recipe Book.",
        type: "success",
      });
      router.replace("/");
    } catch (requestError) {
      setError(getErrorMessageForUser(requestError));
    } finally {
      setBusy(false);
    }
  };

  const resendCode = async () => {
    setError(null);
    setBusy(true);
    try {
      const response = await authApi.resendVerification(email);
      setNotice(response);
      setResendSeconds(60);
      toast.show({
        title: "Check your inbox",
        message: "If your account needs verification, a new code is on its way.",
        type: "info",
      });
    } catch (requestError) {
      setError(getErrorMessageForUser(requestError));
    } finally {
      setBusy(false);
    }
  };

  const startOver = () => {
    setStep("details");
    setNotice(null);
    setError(null);
    setCode("");
  };

  return (
    <section className="auth-layout">
      <div className="auth-intro">
        <div className="auth-ornament" aria-hidden="true">
          ♡
        </div>
        <p className="eyebrow">
          <span className="eyebrow-dot" />
          A PLACE FOR YOUR FAVORITES
        </p>
        <h1>
          Start a book
          <br />
          <em>of your own.</em>
        </h1>
        <p>
          Keep the dishes you love close, and make it easier to find your next
          favorite.
        </p>
      </div>

      <div className="auth-card">
        {step === "details" ? (
          <>
            <div className="auth-card-heading">
              <h2>Create your account</h2>
              <p>We will email you a code to verify your address.</p>
            </div>
            {error ? (
              <div className="auth-notice">
                <AlertBanner message={error} type="error" />
              </div>
            ) : null}
            <form className="auth-form" onSubmit={submitRegistration}>
              <InputField
                label="Your name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="How should we address you?"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={255}
                required
              />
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
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                required
                hint="Choose a password that is hard for others to guess."
              />
              <InputField
                label="Confirm password"
                name="passwordConfirmation"
                type="password"
                autoComplete="new-password"
                placeholder="Enter your password again"
                value={passwordConfirmation}
                onChange={(event) =>
                  setPasswordConfirmation(event.target.value)
                }
                minLength={8}
                required
              />
              <Button
                type="submit"
                className="auth-submit"
                busy={busy}
                disabled={status === "loading"}
              >
                Create account
                <span aria-hidden="true">→</span>
              </Button>
            </form>
            <p className="auth-legal">
              By creating an account, you agree to use Recipe Book responsibly.
            </p>
            <p className="auth-switch">
              Already have an account? <Link href="/login">Sign in</Link>
            </p>
          </>
        ) : (
          <>
            <div className="auth-card-heading">
              <h2>Check your email</h2>
              <p>
                Enter the six-digit verification code sent to{" "}
                <strong>{email}</strong>.
              </p>
            </div>
            {notice ? (
              <div className="auth-notice">
                <AlertBanner message={notice.detail} type="info" />
              </div>
            ) : null}
            {error ? (
              <div className="auth-notice">
                <AlertBanner message={error} type="error" />
              </div>
            ) : null}
            <form className="auth-form" onSubmit={submitVerification}>
              <InputField
                label="Six-digit code"
                name="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                value={code}
                onChange={(event) =>
                  setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                pattern="[0-9]{6}"
                maxLength={6}
                required
                hint="The code expires 10 minutes after it is sent."
              />
              <Button
                type="submit"
                className="auth-submit"
                busy={busy}
                disabled={code.length !== 6}
              >
                Verify email
                <span aria-hidden="true">→</span>
              </Button>
            </form>
            <div className="verification-actions">
              <button
                type="button"
                className="text-action"
                disabled={busy || resendSeconds > 0}
                onClick={resendCode}
              >
                {resendSeconds > 0
                  ? `Resend code in ${resendSeconds}s`
                  : "Resend code"}
              </button>
              <button
                type="button"
                className="text-action"
                disabled={busy}
                onClick={startOver}
              >
                Change email
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
