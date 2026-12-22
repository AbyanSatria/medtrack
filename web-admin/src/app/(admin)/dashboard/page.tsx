"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  DatabaseZap,
  Stethoscope,
  Users,
} from "lucide-react";
import { db } from "@/lib/firebase";
import { formatLocalDate, formatReadableDate, toMillis } from "@/lib/date";
import type { Clinic, QueueItem, UserProfile } from "@/types/meditrack";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  PaymentMethodBadge,
  QueueStatusBadge,
} from "@/components/shared/StatusBadges";

export default function AdminDashboardPage() {
  const today = formatLocalDate();
  const [queues, setQueues] = useState<QueueItem[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [doctors, setDoctors] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Single-field where("visitDate", "==", today) -> 0 composite index needed
    const qQueues = query(
      collection(db, "queues"),
      where("visitDate", "==", today)
    );

    const unsubQueues = onSnapshot(qQueues, (snap) => {
      const items = snap.docs
        .map((d) => ({ ...(d.data() as QueueItem), id: d.id }))
        // Antrian terbaru diletakkan paling atas
        .sort((a, b) => {
          const timeDiff = toMillis(b.createdAt) - toMillis(a.createdAt);
          if (timeDiff !== 0) return timeDiff;
          return b.queueNumber.localeCompare(a.queueNumber);
        });
      setQueues(items);
      setLoading(false);
    });

    const unsubClinics = onSnapshot(collection(db, "clinics"), (snap) => {
      const items = snap.docs
        .map((d) => ({ ...(d.data() as Omit<Clinic, "id">), id: d.id }))
        .sort((a, b) => a.name.localeCompare(b.name));
      setClinics(items);
    });

    const qDoctors = query(
      collection(db, "users"),
      where("role", "==", "doctor")
    );
    const unsubDoctors = onSnapshot(qDoctors, (snap) => {
      const items = snap.docs.map((d) => ({
        ...(d.data() as UserProfile),
        uid: d.id,
      }));
      setDoctors(items);
    });

    return () => {
      unsubQueues();
      unsubClinics();
      unsubDoctors();
    };
  }, [today]);

  const kpi = useMemo(() => {
    const activeQueues = queues.filter((q) => q.status !== "cancelled");
    return {
      total: activeQueues.length,
      waiting: queues.filter(
        (q) => q.status === "waiting" || q.status === "called"
      ).length,
      inProgress: queues.filter((q) => q.status === "in_progress").length,
      completed: queues.filter((q) => q.status === "completed").length,
      bpjsCount: activeQueues.filter((q) => q.paymentMethod === "bpjs_simulasi")
        .length,
      umumCount: activeQueues.filter((q) => q.paymentMethod === "umum").length,
    };
  }, [queues]);

  const clinicSummary = useMemo(() => {
    return clinics.map((clinic) => {
      const clinicQueues = queues.filter(
        (q) => q.clinicId === clinic.id && q.status !== "cancelled"
      );
      const clinicDoctors = doctors.filter((d) => d.clinicId === clinic.id);
      return {
        clinic,
        doctors: clinicDoctors,
        total: clinicQueues.length,
        waiting: clinicQueues.filter(
          (q) => q.status === "waiting" || q.status === "called"
        ).length,
        inProgress: clinicQueues.filter((q) => q.status === "in_progress")
          .length,
        completed: clinicQueues.filter((q) => q.status === "completed").length,
      };
    });
  }, [clinics, queues, doctors]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dashboard Operasional Rumah Sakit
          </h1>
          <p className="text-sm text-slate-500">
            Pemantauan antrian & poliklinik real-time —{" "}
            <strong>{formatReadableDate(today)}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {clinics.length === 0 && process.env.NODE_ENV !== "production" ? (
            <Button asChild variant="outline" className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100">
              <Link href="/demo-seed">
                <DatabaseZap className="h-4 w-4" />
                Isi Data Demo Awal
              </Link>
            </Button>
          ) : null}
          <Button asChild>
            <Link href="/queues">
              Kelola Antrian Hari Ini
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Total Antrian Hari Ini
            </CardTitle>
            <Users className="h-4 w-4 text-sky-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-slate-900">{kpi.total}</div>
            <p className="mt-1 text-xs text-slate-500">
              Umum: <strong>{kpi.umumCount}</strong> • Simulasi BPJS:{" "}
              <strong>{kpi.bpjsCount}</strong>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Menunggu / Dipanggil
            </CardTitle>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-amber-600">
              {kpi.waiting}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Pasien menunggu giliran pemeriksaan
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Sedang Diperiksa
            </CardTitle>
            <Stethoscope className="h-4 w-4 text-indigo-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-indigo-600">
              {kpi.inProgress}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Konsultasi aktif di ruang poliklinik
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Selesai Diperiksa
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-emerald-600">
              {kpi.completed}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Rekam medis & resep selesai diterbitkan
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Ringkasan per Poliklinik */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="h-4 w-4 text-sky-600" />
                Ringkasan Antrian per Poliklinik & Dokter Bertugas
              </CardTitle>
              <CardDescription>
                Distribusi beban pelayanan poliklinik secara real-time hari ini
              </CardDescription>
            </div>
            <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
              <Activity className="mr-1 h-3 w-3" /> Live Firestore
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {clinicSummary.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
              Belum ada data Poliklinik. Tambahkan di menu{" "}
              <Link href="/clinics" className="font-semibold text-sky-600 underline">
                Master Poliklinik
              </Link>{" "}
              atau gunakan{" "}
              <Link href="/demo-seed" className="font-semibold text-sky-600 underline">
                Generate Data Demo
              </Link>
              .
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {clinicSummary.map((item) => (
                <div
                  key={item.clinic.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {item.clinic.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        Kode Antrian: <strong>{item.clinic.code}</strong>
                      </p>
                    </div>
                    <Badge
                      variant={item.clinic.isActive ? "default" : "secondary"}
                    >
                      {item.total} Pasien
                    </Badge>
                  </div>

                  <div className="mt-3 rounded-lg bg-white p-2.5 text-xs border border-slate-100">
                    <span className="font-medium text-slate-500">
                      Dokter yang Menangani:
                    </span>
                    {item.doctors.length > 0 ? (
                      <ul className="mt-1 space-y-0.5 text-slate-800 font-medium">
                        {item.doctors.map((doc) => (
                          <li key={doc.uid}>• {doc.fullName}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 italic text-slate-400">
                        Belum ada dokter ditugaskan
                      </p>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-md bg-amber-50 p-2 text-amber-800">
                      <div className="text-base font-bold">{item.waiting}</div>
                      <div>Tunggu</div>
                    </div>
                    <div className="rounded-md bg-indigo-50 p-2 text-indigo-800">
                      <div className="text-base font-bold">
                        {item.inProgress}
                      </div>
                      <div>Periksa</div>
                    </div>
                    <div className="rounded-md bg-emerald-50 p-2 text-emerald-800">
                      <div className="text-base font-bold">
                        {item.completed}
                      </div>
                      <div>Selesai</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Daftar Antrian Terbaru Hari Ini */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Daftar Antrian Hari Ini ({queues.length})
          </CardTitle>
          <CardDescription>
            Menampilkan nomor antrian, pasien, poliklinik, dokter pemeriksa, dan
            penjamin
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Memuat data antrian real-time...
            </p>
          ) : queues.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Belum ada antrian terdaftar untuk hari ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                    <th className="pb-3 pr-4">No. Antrian</th>
                    <th className="pb-3 pr-4">Nama Pasien</th>
                    <th className="pb-3 pr-4">Poliklinik</th>
                    <th className="pb-3 pr-4">Dokter yang Menangani</th>
                    <th className="pb-3 pr-4">Penjamin</th>
                    <th className="pb-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {queues.slice(0, 10).map((q) => (
                    <tr key={q.id} className="hover:bg-slate-50/80">
                      <td className="py-3 pr-4 font-mono font-bold text-sky-700">
                        <span className="select-text cursor-text">
                          {q.queueNumber}
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {q.patientName}
                      </td>
                      <td className="py-3 pr-4 text-slate-700">
                        {q.clinicName}
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-800">
                        {q.doctorName ? (
                          q.doctorName
                        ) : (
                          <span className="text-xs font-semibold text-amber-700">
                            Menunggu Penetapan Admin
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <PaymentMethodBadge
                          method={q.paymentMethod}
                          bpjsNumber={q.bpjsNumber}
                        />
                      </td>
                      <td className="py-3">
                        <QueueStatusBadge status={q.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
