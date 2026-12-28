import { Sparkles } from "lucide-react";
import { AuthPage } from "./features/auth/AuthPage";
import { useAuth } from "./features/auth/useAuth";
import { InboxPage } from "./features/inbox/InboxPage";

export default function App() {
  const {
    session,
    isLoading,
    login,
    isLoggingIn,
    loginError,
    register,
    isRegistering,
    registerError,
    logout,
    isLoggingOut,
    resetErrors,
  } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#eef2f7] text-slate-500 dark:bg-slate-950 dark:text-slate-400">
        <div className="flex h-11 w-11 animate-pulse items-center justify-center rounded-2xl bg-linear-to-br from-emerald-500 to-teal-600 text-white shadow-md">
          <Sparkles className="h-5 w-5" />
        </div>
        <span className="text-xs font-medium">Checking session...</span>
      </div>
    );
  }

  if (!session) {
    return (
      <AuthPage
        onLogin={login}
        onRegister={register}
        isLoggingIn={isLoggingIn}
        isRegistering={isRegistering}
        loginError={loginError}
        registerError={registerError}
        onResetErrors={resetErrors}
      />
    );
  }

  return (
    <InboxPage
      session={session}
      onLogout={() => void logout(false)}
      onLogoutAllDevices={() => void logout(true)}
      isLoggingOut={isLoggingOut}
    />
  );
}
