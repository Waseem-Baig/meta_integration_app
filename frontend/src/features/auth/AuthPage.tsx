import { useState, type FormEvent } from "react";
import { useTheme } from "../../hooks/useTheme";
import type { LoginInput, RegisterInput } from "../../types/auth";
import { ArrowRight, Building2, Lock, Mail, Moon, Sparkles, Sun, User } from "lucide-react";

interface AuthPageProps {
  onLogin: (input: LoginInput) => Promise<unknown>;
  onRegister: (input: RegisterInput) => Promise<unknown>;
  isLoggingIn: boolean;
  isRegistering: boolean;
  loginError: string | null;
  registerError: string | null;
  onResetErrors: () => void;
}

export function AuthPage({
  onLogin,
  onRegister,
  isLoggingIn,
  isRegistering,
  loginError,
  registerError,
  onResetErrors,
}: AuthPageProps) {
  const { isDark, toggleTheme } = useTheme();
  const [mode, setMode] = useState<"login" | "register">("login");

  const [name, setName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const isBusy = isLoggingIn || isRegistering;
  const errorMessage = mode === "login" ? loginError : registerError;

  function switchMode(next: "login" | "register") {
    setMode(next);
    onResetErrors();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isBusy) return;

    if (mode === "login") {
      await onLogin({ email, password });
    } else {
      await onRegister({
        name,
        email,
        password,
        workspaceName: workspaceName.trim() || undefined,
      });
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#eef2f7] px-4 py-10 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Theme toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        className="absolute top-5 right-5 flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-amber-300 dark:hover:bg-slate-800"
      >
        {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-7 shadow-xl shadow-slate-900/5 sm:p-8 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/40">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-linear-to-br from-emerald-500 via-teal-500 to-cyan-600 text-white shadow-md shadow-emerald-500/25">
            <Sparkles className="h-6 w-6" />
          </div>
          <div className="mt-3 text-[10px] font-bold tracking-[0.34em] text-slate-400 dark:text-slate-500">
            HYPER
          </div>
          <div className="text-xl font-extrabold tracking-[0.16em] text-emerald-600 dark:text-emerald-400">
            CONNECT
          </div>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {mode === "login"
              ? "Sign in to your unified Instagram & Facebook inbox"
              : "Create your workspace to start connecting channels"}
          </p>
        </div>

      {/* Mode toggle tabs */}
      <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
        <button
          type="button"
          onClick={() => switchMode("login")}
          className={`rounded-lg py-2 text-xs font-semibold transition ${
            mode === "login"
              ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white"
              : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => switchMode("register")}
          className={`rounded-lg py-2 text-xs font-semibold transition ${
            mode === "register"
              ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white"
              : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          Create Workspace
        </button>
      </div>

      {/* Form */}
      <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
        {mode === "register" && (
          <>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Your Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Waseem"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-3 pl-9 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:focus:border-emerald-400 dark:focus:bg-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Workspace Name{" "}
                <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <div className="relative">
                <Building2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder="Zenoti Spa Pasadena"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-3 pl-9 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:focus:border-emerald-400 dark:focus:bg-slate-800"
                />
              </div>
            </div>
          </>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-3 pl-9 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:focus:border-emerald-400 dark:focus:bg-slate-800"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="password"
              required
              minLength={8}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-3 pl-9 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:focus:border-emerald-400 dark:focus:bg-slate-800"
            />
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
          >
            {errorMessage}
          </div>
        )}

        <button
          type="submit"
          disabled={isBusy}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-emerald-600 to-teal-600 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:from-emerald-500 hover:to-teal-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isBusy
            ? mode === "login"
              ? "Signing in..."
              : "Creating workspace..."
            : mode === "login"
              ? "Sign In"
              : "Create Workspace"}
          {!isBusy && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
      </div>
    </div>
  );
}
