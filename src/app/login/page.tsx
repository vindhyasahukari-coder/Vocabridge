"use client";

import { useRouter } from "next/navigation";
import { AuthWelcome } from "@/components/app/AuthWelcome";

export default function LoginPage() {
  const router = useRouter();

  return (
    <div className="min-h-[calc(100dvh-4rem)] flex flex-col">
      <AuthWelcome
        onAuthenticated={(_email, isGuest) => {
          if (!isGuest) {
            try {
              localStorage.removeItem("vb-auth-guest");
            } catch {
              // Ignore
            }
          }
          router.push("/app");
        }}
      />
    </div>
  );
}
