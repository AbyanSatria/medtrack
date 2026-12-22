"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  DatabaseZap,
  Loader2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  DEMO_DEFAULT_PASSWORD,
  generateMediTrackDemoData,
  type SeedResultSummary,
} from "@/lib/seed";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function DemoSeedPage() {
  const isDev = process.env.NODE_ENV !== "production";
  const [running, setRunning] = useState(false);
  const [progressStep, setProgressStep] = useState<string>("");
  const [result, setResult] = useState<SeedResultSummary | null>(null);

  if (!isDev) {
    return (
      <Card className="border-rose-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-rose-700">
            <ShieldAlert className="h-5 w-5" />
            Halaman Khusus Mode Development
          </CardTitle>
          <CardDescription>
            Fitur Generate Data Demo dinonaktifkan pada lingkungan produksi.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const handleRunSeed = async () => {
    setRunning(true);
    setProgressStep("Memulai inisialisasi data demo...");
    try {
      const summary = await generateMediTrackDemoData((step) =>
        setProgressStep(step)
      );
      setResult(summary);
      toast.success("Seluruh Data Demo MediTrack berhasil diisi ke Firestore!");
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Gagal melakukan seed data demo."
      );
    } finally {
      setRunning(false);
      setProgressStep("");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Generate Data Demo MediTrack
          </h1>
          <Badge className="bg-amber-100 text-amber-800 border-amber-300">
            Development Mode Only
          </Badge>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Isi data awal sekali klik ke Firebase Auth & Cloud Firestore untuk
          kebutuhan uji coba dan presentasi tanpa memutus sesi login Admin Anda.
        </p>
      </div>

      <Card className="border-sky-200 bg-gradient-to-br from-white to-sky-50/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <DatabaseZap className="h-5 w-5 text-sky-600" />
            Paket Data Demo Sekali Klik
          </CardTitle>
          <CardDescription>
            Menjalankan proses ini bersifat <em>idempotent</em> (aman dijalankan
            ulang tanpa menduplikasi akun email yang sama).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="grid gap-2.5 text-sm text-slate-700 sm:grid-cols-2">
            <li className="rounded-lg border border-slate-200 bg-white p-3">
              <strong>3 Poliklinik Aktif</strong>
              <p className="text-xs text-slate-500">
                Poli Umum (UM), Poli Gigi (GG), Poli Penyakit Dalam (PD)
              </p>
            </li>
            <li className="rounded-lg border border-slate-200 bg-white p-3">
              <strong>3 Akun Dokter & Jadwal Senin–Minggu</strong>
              <p className="text-xs text-slate-500">
                dr. Andi Pratama (UM), drg. Siti Rahma (GG), dr. Budi Santoso,
                Sp.PD (PD)
              </p>
            </li>
            <li className="rounded-lg border border-slate-200 bg-white p-3">
              <strong>2 Akun Pasien (Umum & Simulasi BPJS)</strong>
              <p className="text-xs text-slate-500">
                Rina Wulandari (Simulasi BPJS + Alergi Penisilin) & Agus Saputra
                (Umum)
              </p>
            </li>
            <li className="rounded-lg border border-slate-200 bg-white p-3">
              <strong>4 Antrian Hari Ini + Contoh Rekam Medis & Resep</strong>
              <p className="text-xs text-slate-500">
                Termasuk jadwal minum obat harian (<code>medication_logs</code>)
                hari ini
              </p>
            </li>
          </ul>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Button size="lg" onClick={handleRunSeed} disabled={running}>
              {running ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sedang Mengisi Data...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate Data Demo Sekarang
                </>
              )}
            </Button>
            {progressStep ? (
              <span className="text-sm font-medium text-sky-700">
                {progressStep}
              </span>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {result ? (
        <Card className="border-emerald-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-emerald-800">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              Data Demo Berhasil Dibuat!
            </CardTitle>
            <CardDescription>
              {result.clinicsCount} Poli • {result.doctorsCount} Dokter •{" "}
              {result.patientsCount} Pasien • {result.schedulesCount} Jadwal •{" "}
              {result.queuesCount} Antrian Hari Ini •{" "}
              {result.medicationLogsCount} Jadwal Minum Obat. Gunakan akun di
              bawah ini untuk login di aplikasi Mobile (Expo Go):
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                    <th className="pb-2.5 pr-4">Role</th>
                    <th className="pb-2.5 pr-4">Nama & Poliklinik</th>
                    <th className="pb-2.5 pr-4">Email Login</th>
                    <th className="pb-2.5">Kata Sandi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.demoAccounts.map((acc) => (
                    <tr key={acc.email}>
                      <td className="py-2.5 pr-4 font-medium text-slate-700">
                        {acc.role}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold text-slate-900">
                        {acc.name}
                        {acc.clinic ? (
                          <span className="ml-2 text-xs font-normal text-sky-700">
                            ({acc.clinic})
                          </span>
                        ) : null}
                      </td>
                      <td className="select-text cursor-text py-2.5 pr-4 font-mono text-xs text-slate-800">
                        {acc.email}
                      </td>
                      <td className="select-text cursor-text py-2.5 font-mono text-xs font-semibold text-emerald-700">
                        {DEMO_DEFAULT_PASSWORD}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
