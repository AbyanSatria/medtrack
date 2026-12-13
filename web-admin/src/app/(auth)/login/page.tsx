"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { auth, db, isFirebaseConfigured } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AdminLoginPage() {
  const router = useRouter();
  const { firebaseUser, profile, loading, logout } = useAuth();

  const [mode, setMode] = useState<"login" | "bootstrap">("login");
  const [canBootstrap, setCanBootstrap] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("Administrator RS MediTrack");
  const [phone, setPhone] = useState("081200000000");

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    getDoc(doc(db, "system_meta", "bootstrap"))
      .then((snap) => {
        setCanBootstrap(!snap.exists());
      })
      .catch(() => {
        setCanBootstrap(false);
      });
  }, []);

  useEffect(() => {
    if (!loading && firebaseUser && profile?.role === "admin") {
      router.replace("/dashboard");
    }
  }, [firebaseUser, profile, loading, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFirebaseConfigured) {
      toast.error("Konfigurasi Firebase (.env.local) belum diisi.");
      return;
    }
    setSubmitting(true);
    try {
      const cred = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      const userSnap = await getDoc(doc(db, "users", cred.user.uid));
      if (!userSnap.exists() || userSnap.data()?.role !== "admin") {
        await logout();
        toast.error(
          "Akses ditolak. Akun ini bukan akun Administrator Rumah Sakit."
        );
        return;
      }
      toast.success("Berhasil masuk ke MediTrack Admin.");
      router.replace("/dashboard");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Gagal masuk, periksa email & sandi.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrapAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFirebaseConfigured) {
      toast.error("Konfigurasi Firebase (.env.local) belum diisi.");
      return;
    }
    if (password.length < 6) {
      toast.error("Kata sandi minimal 6 karakter.");
      return;
    }
    setSubmitting(true);
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      const uid = cred.user.uid;
      const batch = writeBatch(db);

      batch.set(doc(db, "system_meta", "bootstrap"), {
        bootstrappedBy: uid,
        email: email.trim(),
        createdAt: serverTimestamp(),
      });

      batch.set(doc(db, "users", uid), {
        uid,
        email: email.trim(),
        fullName: fullName.trim() || "Administrator RS",
        role: "admin",
        nik: "0000000000000000",
        phone: phone.trim() || "-",
        dateOfBirth: "1990-01-01",
        allergies: [],
        insuranceType: "umum",
        bpjsNumber: null,
        specialization: null,
        clinicId: null,
        clinicName: null,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      toast.success("Akun Admin pertama berhasil dibuat!");
      router.replace("/dashboard");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Gagal membuat akun Admin awal.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-sky-50 via-white to-slate-100 p-4">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-600 text-white shadow-md">
          <Activity className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            MediTrack <span className="text-sky-600">Admin</span>
          </h1>
          <p className="text-xs text-slate-500">
            Sistem Informasi Administrasi Rumah Sakit
          </p>
        </div>
      </div>

      {!isFirebaseConfigured ? (
        <div className="mb-4 w-full max-w-md rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Firebase Belum Dikonfigurasi</p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                Salin file <code>web-admin/.env.example</code> menjadi{" "}
                <code>web-admin/.env.local</code> lalu isi kredensial Web App
                dari Firebase Console.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <Card className="w-full max-w-md border-slate-200 shadow-lg">
        <CardHeader className="space-y-1">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xl">
              {mode === "login"
                ? "Masuk Panel Admin"
                : "Setup Akun Admin Pertama"}
            </CardTitle>
            <ShieldCheck className="h-5 w-5 text-sky-600" />
          </div>
          <CardDescription>
            {mode === "login"
              ? "Gunakan akun ber-role Admin untuk mengelola antrian & poliklinik."
              : "Database masih baru. Buat akun Admin pertama secara atomik (hanya dapat dilakukan 1 kali)."}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form
            onSubmit={mode === "login" ? handleLogin : handleBootstrapAdmin}
            className="space-y-4"
          >
            {mode === "bootstrap" ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="fullName">Nama Lengkap Admin</Label>
                  <Input
                    id="fullName"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Administrator RS MediTrack"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Nomor Telepon</Label>
                  <Input
                    id="phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    required
                  />
                </div>
              </>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="email">Email Administrator</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  id="email"
                  type="email"
                  className="pl-9"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@meditrack.id"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Kata Sandi</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  id="password"
                  type="password"
                  className="pl-9"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  required
                />
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting
                ? "Memproses..."
                : mode === "login"
                ? "Masuk ke Dashboard"
                : "Buat Akun Admin Pertama"}
            </Button>
          </form>

          {canBootstrap ? (
            <div className="mt-4 border-t border-slate-100 pt-4 text-center">
              {mode === "login" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full text-sky-700 border-sky-200 bg-sky-50 hover:bg-sky-100"
                  onClick={() => setMode("bootstrap")}
                >
                  <UserPlus className="h-4 w-4" />
                  Belum ada Admin? Setup Akun Admin Pertama
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={() => setMode("login")}
                >
                  Sudah punya akun Admin? Kembali ke Login
                </Button>
              )}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
