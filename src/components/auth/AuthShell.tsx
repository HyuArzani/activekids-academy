"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Database, LogIn, KeyRound, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { StudentListNoAccess } from "@/components/students/StudentList";
import { ParentPortal } from "@/components/parent/ParentPortal";
import { AdminShell } from "@/components/admin/AdminShell";
import { CoachPortal } from "@/components/coach/CoachPortal";
import { AcademyLandingPage } from "@/components/public/AcademyLandingPage";
import { PublicRegistrationForm } from "@/components/public/PublicRegistrationForm";
import { PublicApplicationStatus } from "@/components/public/PublicApplicationStatus";
import { PublicFooter, PublicNavbar } from "@/components/public/PublicSiteChrome";
import { publicSiteConfig } from "@/config/public-site";
import { usePublicNavHidden } from "@/components/public/use-public-nav-hidden";
import { hrefWithAcademy, publicAcademyIdFromParam } from "@/lib/domain/public-academy";
import { parentErrorFromResponse } from "@/lib/parent-ui/messages";

const SESSION_ENDED_NOTICE = "Sesi Anda sudah berakhir. Silakan masuk kembali.";
const LOGGED_OUT_NOTICE = "Anda sudah keluar.";

interface SanitizedPrincipal {
  userId: string;
  email: string;
  fullName: string | null;
  mustChangePassword: boolean;
  memberships: { academyId: string; role: "admin" | "coach" | "parent" }[];
}

type PortalRole = "admin" | "parent" | "coach";
type AuthShellMode = "public" | PortalRole;
type View = "loading" | "landing" | "loginForm" | "registerForm" | "applicationStatus" | "changePassword" | "loggedIn";
type PublicView = "landing" | "loginForm" | "registerForm" | "applicationStatus";

/**
 * Public views live in the URL: `/domain?view=register`, `?view=status`
 * (with `&ref=<id>`), and `?view=login`. No view means the landing page.
 * Back, refresh, and deep links then show the same view.
 */
function publicViewFromParams(view: string | null): PublicView {
  if (view === "register") return "registerForm";
  if (view === "status") return "applicationStatus";
  if (view === "login") return "loginForm";
  return "landing";
}

interface FormState {
  loading: boolean;
  error: string | null;
  success: string | null;
}

const INITIAL_FORM: FormState = { loading: false, error: null, success: null };

function dashboardPathFor(
  principal: SanitizedPrincipal,
  requestedMode: AuthShellMode,
): string | null {
  const roles = principal.memberships.map((membership) => membership.role);
  const role =
    requestedMode !== "public" && roles.includes(requestedMode)
      ? requestedMode
      : (["admin", "parent", "coach"] as const).find((candidate) =>
          roles.includes(candidate),
        );
  return role ? `/${role}` : null;
}

export function AuthShell({ mode }: { mode: AuthShellMode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  // A public link may carry ?academyId=…; it is kept across the public views.
  const publicAcademyId = publicAcademyIdFromParam(searchParams.get("academyId"));
  const publicHref = (target: "login" | "register" | "status") =>
    hrefWithAcademy(`/domain?view=${target}`, publicAcademyId);
  const [stateView, setView] = useState<View>(
    mode === "public" ? "landing" : "loading",
  );
  // In public mode the view comes from the URL, except after a login, where
  // the post-login states (change password, logged in) stay in state.
  const isPostLogin = stateView === "changePassword" || stateView === "loggedIn";
  const view: View =
    mode === "public" && !isPostLogin
      ? publicViewFromParams(searchParams.get("view"))
      : stateView;
  // Register and status show the same nav and footer links as the landing
  // page. The links appear only when the landing content for this academy is known.
  const publicNavHidden = usePublicNavHidden(
    publicAcademyId,
    mode === "public" && (view === "registerForm" || view === "applicationStatus"),
  );
  // Added to the register URL after a submit. It makes the success screen survive a refresh.
  const terkirim = searchParams.get("terkirim") === "1";
  const [principal, setPrincipal] = useState<SanitizedPrincipal | null>(null);
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [loginState, setLoginState] = useState<FormState>(INITIAL_FORM);
  const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "" });
  const [pwState, setPwState] = useState<FormState>(INITIAL_FORM);
  // Notice shown above the login form after a logout or an expired session.
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  // Shared academy selection across admin + parent views.
  const [selectedAcademyId, setSelectedAcademyId] = useState("");
  const isAuthenticatedDashboard =
    view === "loggedIn" &&
    principal !== null &&
    principal.memberships.some((membership) => membership.role === mode);

  // Initial session load. Inlined IIFE so the React Compiler doesn't flag
  // a useCallback dependency on setState (the setState calls happen after
  // await, so they're not synchronous-within-effect, but the compiler's
  // static analysis is conservative).
  useEffect(() => {
    if (mode === "public") {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/auth/session");
        if (cancelled) return;
        if (res.status === 401 || !res.ok) {
          setPrincipal(null);
          setView("loginForm");
          return;
        }
        const data = (await res.json()) as { principal: SanitizedPrincipal };
        if (cancelled) return;
        setPrincipal(data.principal);
        // Initialize the shared academy selection to the first admin or parent membership.
        const selectedMembership =
          data.principal.memberships.find((membership) => membership.role === mode) ??
          data.principal.memberships.find((membership) => membership.role === "admin") ??
          data.principal.memberships.find((membership) => membership.role === "parent") ??
          data.principal.memberships.find((membership) => membership.role === "coach");
        if (selectedMembership) {
          setSelectedAcademyId(selectedMembership.academyId);
        }
        const dashboardPath = dashboardPathFor(data.principal, mode);
        if (dashboardPath && dashboardPath !== `/${mode}`) {
          router.replace(dashboardPath);
          return;
        }
        setView(data.principal.mustChangePassword ? "changePassword" : "loggedIn");
      } catch {
        if (cancelled) return;
        setPrincipal(null);
        setView("loginForm");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, router]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginState({ loading: true, error: null, success: null });
    setSessionNotice(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(loginForm),
      });
      if (!res.ok) {
        // The server message is never shown. A 401 is a wrong email or password.
        const reason = res.status === 401 ? "Email atau kata sandi salah." : await parentErrorFromResponse(res);
        setLoginState({
          loading: false,
          error: `Gagal masuk. ${reason}`,
          success: null,
        });
        return;
      }
      const data = (await res.json()) as { principal?: SanitizedPrincipal };
      if (data.principal) {
        setPrincipal(data.principal);
        const selectedMembership =
          data.principal.memberships.find((membership) => membership.role === mode) ??
          data.principal.memberships.find((membership) => membership.role === "admin") ??
          data.principal.memberships.find((membership) => membership.role === "parent") ??
          data.principal.memberships.find((membership) => membership.role === "coach");
        if (selectedMembership) {
          setSelectedAcademyId(selectedMembership.academyId);
        }
        setView(data.principal.mustChangePassword ? "changePassword" : "loggedIn");
        setLoginForm({ email: "", password: "" });
        setLoginState({ loading: false, error: null, success: "Berhasil masuk" });
        const dashboardPath = dashboardPathFor(data.principal, mode);
        if (dashboardPath && dashboardPath !== `/${mode}`) {
          router.replace(dashboardPath);
        }
      }
    } catch {
      setLoginState({ loading: false, error: "Kesalahan jaringan", success: null });
    }
  }

  async function handleLogout() {
    // Read CSRF cookie (NOT HttpOnly, JS can read it)
    const csrfMatch = document.cookie
      .split("; ")
      .find((c) => c.startsWith("futsal_csrf="));
    const csrfToken = csrfMatch?.split("=")[1] ?? "";
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
      });
    } catch {
      // ignore — logout is idempotent
    }
    setPrincipal(null);
    setSelectedAcademyId("");
    // Owner decision D-07: a parent goes to the public landing page after
    // logout. Admins and coaches stay on their login form with a notice.
    if (mode === "parent") {
      router.replace("/");
      return;
    }
    setSessionNotice(LOGGED_OUT_NOTICE);
    setView("loginForm");
  }

  // Called when a portal fetch returns 401 (session expired).
  // Shows the login form with a notice, without calling the logout API (the
  // session is already invalid; calling logout would be redundant).
  function handleSessionExpired() {
    setPrincipal(null);
    setSelectedAcademyId("");
    setSessionNotice(SESSION_ENDED_NOTICE);
    setView("loginForm");
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwState({ loading: true, error: null, success: null });
    // Read the CSRF cookie (NOT HttpOnly, JS can read it) for the
    // X-CSRF-Token header. The change-password endpoint requires CSRF
    // protection (same as logout).
    const csrfMatch = document.cookie
      .split("; ")
      .find((c) => c.startsWith("futsal_csrf="));
    const csrfToken = csrfMatch?.split("=")[1] ?? "";
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify(pwForm),
      });
      if (!res.ok) {
        setPwState({
          loading: false,
          error: `Gagal mengubah kata sandi. ${await parentErrorFromResponse(res)}`,
          success: null,
        });
        return;
      }
      const data = (await res.json()) as { principal?: SanitizedPrincipal };
      if (data.principal) {
        setPrincipal(data.principal);
        const selectedMembership =
          data.principal.memberships.find((membership) => membership.role === mode) ??
          data.principal.memberships.find((membership) => membership.role === "admin") ??
          data.principal.memberships.find((membership) => membership.role === "parent") ??
          data.principal.memberships.find((membership) => membership.role === "coach");
        if (selectedMembership) {
          setSelectedAcademyId(selectedMembership.academyId);
        }
        setView("loggedIn");
        setPwForm({ currentPassword: "", newPassword: "" });
        setPwState({ loading: false, error: null, success: "Kata sandi diubah" });
      }
    } catch {
      setPwState({ loading: false, error: "Kesalahan jaringan", success: null });
    }
  }

  if (mode === "public" && view === "landing") {
    return (
      <AcademyLandingPage
        academyId={publicAcademyId}
        onLoginClick={() => router.push(publicHref("login"))}
        onRegisterClick={() => router.push(publicHref("register"))}
        onCheckStatusClick={() => router.push(publicHref("status"))}
      />
    );
  }

  // Registration and status use the public header and footer only, so the
  // parent sees one header above the form (not the admin-style header too).
  if (mode === "public" && (view === "registerForm" || view === "applicationStatus")) {
    return (
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <PublicNavbar
          activePage="home"
          onLoginClick={() => router.push(publicHref("login"))}
          hidden={publicNavHidden}
          academyId={publicAcademyId}
        />
        <main className="flex-1 pb-12">
          {view === "registerForm" && (
            <PublicRegistrationForm
              key={terkirim ? "sent" : "form"}
              academyId={publicAcademyId}
              terkirim={terkirim}
              onBack={() => router.push("/")}
              onSubmitted={() => router.replace(`${publicHref("register")}&terkirim=1`)}
              onCheckStatus={(applicationId) =>
                router.push(`${publicHref("status")}&ref=${encodeURIComponent(applicationId)}`)
              }
            />
          )}
          {view === "applicationStatus" && (
            <PublicApplicationStatus
              onBack={() => router.push("/")}
              onLoginClick={() => router.push("/domain?view=login")}
              initialReference={searchParams.get("ref") ?? ""}
              whatsappNumber={publicSiteConfig.contact.whatsapp}
              hasContact={Boolean(publicSiteConfig.contact.phone || publicSiteConfig.contact.email || publicSiteConfig.contact.whatsapp)}
            />
          )}
        </main>
        <PublicFooter academyId={publicAcademyId} hidden={publicNavHidden} />
      </div>
    );
  }

  return (
    <div className={isAuthenticatedDashboard ? "min-h-screen" : "min-h-screen flex flex-col bg-background text-foreground"}>
      {!isAuthenticatedDashboard && <header className="border-b bg-card">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2 text-primary">
              <Database className="h-6 w-6" aria-hidden />
            </div>
            <div>
              <h1 className="text-xl font-semibold leading-tight sm:text-2xl">
                ActiveKids Academy
              </h1>
              <p className="text-sm text-muted-foreground">
                {mode === "admin" ? "Dasbor Admin" : mode === "parent" ? "Portal Wali" : mode === "coach" ? "Portal Pelatih" : "Akun Akademi"}
              </p>
            </div>
          </div>
        </div>
      </header>}

      <main className={isAuthenticatedDashboard ? "w-full" : "mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8"}>
        {view === "loading" && (
          <Card>
            <CardContent className="p-6">
              <p className="text-sm text-muted-foreground">Memuat sesi…</p>
            </CardContent>
          </Card>
        )}

        {view === "loginForm" && (
          <Card className="mx-auto max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <LogIn className="h-5 w-5" aria-hidden /> Masuk
              </CardTitle>
              <CardDescription>Masukkan email dan kata sandi Anda.</CardDescription>
            </CardHeader>
            <CardContent>
              {sessionNotice && (
                <p role="status" className="mb-4 rounded-md border bg-muted/30 p-3 text-sm">
                  {sessionNotice}
                </p>
              )}
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    className="h-11"
                    autoComplete="email"
                    required
                    value={loginForm.email}
                    onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                    disabled={loginState.loading}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Kata Sandi</Label>
                  <Input
                    id="password"
                    type="password"
                    className="h-11"
                    autoComplete="current-password"
                    required
                    minLength={8}
                    value={loginForm.password}
                    onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                    disabled={loginState.loading}
                  />
                </div>
                {loginState.error && (
                  <p role="alert" className="text-sm text-destructive flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" aria-hidden />
                    {loginState.error}
                  </p>
                )}
                <Button type="submit" className="h-11 w-full" disabled={loginState.loading}>
                  {loginState.loading ? "Memproses…" : "Masuk"}
                </Button>
                <p className="text-xs text-muted-foreground">
                  Masuk dengan akun yang terdaftar untuk portal ini.
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11 w-full"
                  onClick={() => router.push("/")}
                >
                  ← Kembali ke halaman akademi
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {view === "changePassword" && principal && (
          <Card className="mx-auto max-w-md border-amber-300">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                <KeyRound className="h-5 w-5" aria-hidden /> Buat kata sandi baru
              </CardTitle>
              <CardDescription>
                Akun Anda dibuat dengan kata sandi awal. Anda harus
                mengatur kata sandi baru sebelum mengakses sistem.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="currentPassword">Kata sandi saat ini</Label>
                  <Input
                    id="currentPassword"
                    type="password"
                    className="h-11"
                    autoComplete="current-password"
                    required
                    value={pwForm.currentPassword}
                    onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                    disabled={pwState.loading}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="newPassword">Kata sandi baru (min 8 karakter)</Label>
                  <Input
                    id="newPassword"
                    type="password"
                    className="h-11"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={pwForm.newPassword}
                    onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                    disabled={pwState.loading}
                  />
                </div>
                {pwState.error && (
                  <p role="alert" className="text-sm text-destructive flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" aria-hidden />
                    {pwState.error}
                  </p>
                )}
                {pwState.success && (
                  <p className="text-sm text-emerald-600 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" aria-hidden />
                    {pwState.success}
                  </p>
                )}
                <Button type="submit" className="h-11 w-full" disabled={pwState.loading}>
                  {pwState.loading ? "Mengubah…" : "Ubah Kata Sandi"}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {view === "loggedIn" && principal && mode === "admin" && principal.memberships.some((m) => m.role === "admin") && (
          <AdminShell
            memberships={principal.memberships}
            selectedAcademyId={selectedAcademyId}
            onSelectAcademy={setSelectedAcademyId}
            userEmail={principal.email}
            onLogout={handleLogout}
          />
        )}
        {view === "loggedIn" && principal && mode === "parent" && principal.memberships.some((m) => m.role === "parent") && (
          <ParentPortal
            memberships={principal.memberships}
            selectedAcademyId={selectedAcademyId}
            onSelectAcademy={setSelectedAcademyId}
            onSessionExpired={handleSessionExpired}
            userEmail={principal.email}
            onLogout={handleLogout}
          />
        )}
        {view === "loggedIn" && principal && mode === "coach" && principal.memberships.some((m) => m.role === "coach") && (
          <CoachPortal
            memberships={principal.memberships}
            selectedAcademyId={selectedAcademyId}
            onSelectAcademy={setSelectedAcademyId}
            onSessionExpired={handleSessionExpired}
            userEmail={principal.email}
            onLogout={handleLogout}
          />
        )}
        {view === "loggedIn" && principal && !isAuthenticatedDashboard && <StudentListNoAccess />}
      </main>

      {!isAuthenticatedDashboard && <footer className="border-t bg-card mt-auto">
        <div className="mx-auto max-w-5xl px-4 py-4 text-xs text-muted-foreground sm:px-6">
          ActiveKids Academy
        </div>
      </footer>}
    </div>
  );
}
