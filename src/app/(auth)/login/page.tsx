import React, { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { Spinner } from "@/components/ui/Spinner";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-12 text-[var(--accent)]">
          <Spinner className="h-6 w-6" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
