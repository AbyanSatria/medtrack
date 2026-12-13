"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Activity, ShieldAlert } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { Button } from "@/components/ui/button";

export default function AdminProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { firebaseUser, profile, loading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !firebaseUser) {
      router.replace("/login");
    }
  }, [loading, firebaseUser, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-2.5 text-slate-600">
          <Activity className="h-5 w-5 animate-pulse text-sky-600" />
          <span className="text-sm font-medium">Memverifikasi sesi Admin...</span>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return null;
  }

  if (profile?.role !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md rounded-xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-600" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">
            Akses Khusus Administrator
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Akun Anda terdaftar sebagai{" "}
            <strong className="uppercase">{profile?.role || "non-admin"}</strong>.
            Pasien dan Dokter mengakses sistem melalui aplikasi{" "}
            <strong>MediTrack Mobile</strong>.
          </p>
          <Button
            className="mt-4"
            variant="destructive"
            onClick={async () => {
              await logout();
              router.replace("/login");
            }}
          >
            Keluar & Ganti Akun
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <AdminSidebar />
      <main className="flex-1 overflow-y-auto p-6 lg:p-8">{children}</main>
    </div>
  );
}
