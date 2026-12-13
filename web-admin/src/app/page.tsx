"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Activity } from "lucide-react";

export default function HomePage() {
  const { firebaseUser, profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (firebaseUser && profile?.role === "admin") {
      router.replace("/dashboard");
    } else {
      router.replace("/login");
    }
  }, [firebaseUser, profile, loading, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="flex items-center gap-3 text-slate-600">
        <Activity className="h-5 w-5 animate-pulse text-sky-600" />
        <span className="text-sm font-medium">Memuat MediTrack Admin...</span>
      </div>
    </div>
  );
}
