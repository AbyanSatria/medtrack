"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { toast } from "sonner";
import {
  Calendar,
  ListOrdered,
  Megaphone,
  Search,
  Stethoscope,
  UserCheck,
  XCircle,
} from "lucide-react";
import { db } from "@/lib/firebase";
import {
  formatLocalDate,
  formatReadableDate,
  getDayOfWeekIndo,
  toMillis,
} from "@/lib/date";
import type {
  Clinic,
  DoctorSchedule,
  QueueItem,
} from "@/types/meditrack";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  PaymentMethodBadge,
  QueueStatusBadge,
} from "@/components/shared/StatusBadges";

type QueueViewTab = "waiting_queue" | "calls_and_exam";

export default function AdminQueuesPage() {
  const [activeTab, setActiveTab] = useState<QueueViewTab>("waiting_queue");
  const [selectedDate, setSelectedDate] = useState<string>(formatLocalDate());
  const [selectedClinicId, setSelectedClinicId] = useState<string>("all");
  const [searchKeyword, setSearchKeyword] = useState<string>("");

  const [queues, setQueues] = useState<QueueItem[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [selectedDoctorDraft, setSelectedDoctorDraft] = useState<
    Record<string, string>
  >({});
  const dateInputRef = useRef<HTMLInputElement | null>(null);

  const openDatePicker = () => {
    const el = dateInputRef.current;
    if (!el) return;
    if (typeof el.showPicker === "function") {
      try {
        el.showPicker();
        return;
      } catch {
        // Fallback jika browser memblokir showPicker
      }
    }
    el.focus();
    el.click();
  };

  useEffect(() => {
    const unsubClinics = onSnapshot(collection(db, "clinics"), (snap) => {
      setClinics(
        snap.docs
          .map((d) => ({ ...(d.data() as Omit<Clinic, "id">), id: d.id }))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
    });

    const unsubSchedules = onSnapshot(
      collection(db, "doctor_schedules"),
      (snap) => {
        setSchedules(
          snap.docs
            .map((d) => ({
              ...(d.data() as Omit<DoctorSchedule, "id">),
              id: d.id,
            }))
            .filter((s) => s.isActive)
        );
      }
    );

    return () => {
      unsubClinics();
      unsubSchedules();
    };
  }, []);

  useEffect(() => {
    // Query 1 field equality ("visitDate") -> bebas error composite index Firestore
    const q = query(
      collection(db, "queues"),
      where("visitDate", "==", selectedDate)
    );
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs
        .map((d) => ({ ...(d.data() as QueueItem), id: d.id }))
        // Antrian terbaru diletakkan paling atas
        .sort((a, b) => {
          const timeDiff = toMillis(b.createdAt) - toMillis(a.createdAt);
          if (timeDiff !== 0) return timeDiff;
          return b.queueNumber.localeCompare(a.queueNumber);
        });
      setQueues(list);
    });
    return () => unsub();
  }, [selectedDate]);

  const getAvailableDoctorsForQueue = (q: QueueItem): DoctorSchedule[] => {
    const dayName = getDayOfWeekIndo(q.visitDate);
    const matched = schedules.filter(
      (s) => s.clinicId === q.clinicId && s.dayOfWeek === dayName && s.isActive
    );
    // Deduplikasi berdasarkan doctorId bila dokter punya >1 slot di hari yang sama
    const uniqueMap = new Map<string, DoctorSchedule>();
    for (const item of matched) {
      if (!uniqueMap.has(item.doctorId)) {
        uniqueMap.set(item.doctorId, item);
      }
    }
    return Array.from(uniqueMap.values()).sort((a, b) =>
      a.startTime.localeCompare(b.startTime)
    );
  };

  const baseFiltered = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    return queues.filter((q) => {
      if (selectedClinicId !== "all" && q.clinicId !== selectedClinicId) {
        return false;
      }
      if (kw) {
        const match =
          q.queueNumber.toLowerCase().includes(kw) ||
          q.patientName.toLowerCase().includes(kw) ||
          (q.doctorName || "").toLowerCase().includes(kw) ||
          q.clinicName.toLowerCase().includes(kw);
        if (!match) return false;
      }
      return true;
    });
  }, [queues, selectedClinicId, searchKeyword]);

  const waitingQueues = useMemo(
    () =>
      baseFiltered.filter(
        (q) => q.status === "waiting" || q.status === "cancelled"
      ),
    [baseFiltered]
  );

  const callAndExamQueues = useMemo(
    () =>
      baseFiltered.filter(
        (q) =>
          q.status === "called" ||
          q.status === "in_progress" ||
          q.status === "completed"
      ),
    [baseFiltered]
  );

  const unassignedCount = useMemo(
    () =>
      waitingQueues.filter((q) => q.status === "waiting" && !q.doctorId).length,
    [waitingQueues]
  );

  const handleAssignDoctor = async (queue: QueueItem) => {
    const chosenDoctorId =
      selectedDoctorDraft[queue.id] ?? queue.doctorId ?? "";
    const available = getAvailableDoctorsForQueue(queue);
    const chosenSched = available.find((s) => s.doctorId === chosenDoctorId);

    if (!chosenSched) {
      toast.error("Pilih dokter yang tersedia pada jadwal poliklinik ini.");
      return;
    }

    setUpdatingId(queue.id);
    try {
      await updateDoc(doc(db, "queues", queue.id), {
        doctorId: chosenSched.doctorId,
        doctorName: chosenSched.doctorName,
        updatedAt: serverTimestamp(),
      });
      toast.success(
        `Antrian ${queue.queueNumber} (${queue.patientName}) ditugaskan ke ${chosenSched.doctorName}.`
      );
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menugaskan dokter."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCancelQueue = async (queue: QueueItem) => {
    if (
      !window.confirm(
        `Batalkan antrian ${queue.queueNumber} atas nama ${queue.patientName}?`
      )
    ) {
      return;
    }
    setUpdatingId(queue.id);
    try {
      await updateDoc(doc(db, "queues", queue.id), {
        status: "cancelled",
        updatedAt: serverTimestamp(),
      });
      toast.success(`Antrian ${queue.queueNumber} telah dibatalkan.`);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Gagal membatalkan antrian."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Manajemen Antrian & Penugasan Dokter
        </h1>
        <p className="text-sm text-slate-500">
          Admin menetapkan dokter berdasarkan ketersediaan jadwal poliklinik.
          Pemanggilan, pemeriksaan, hingga selesai ditangani langsung oleh
          Dokter di aplikasi Mobile.
        </p>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="visitDate">Tanggal Kunjungan</Label>
              <div className="relative">
                <button
                  type="button"
                  onClick={openDatePicker}
                  className="flex h-9 w-full cursor-pointer items-center justify-between rounded-md border border-input bg-white px-3 py-1 text-sm text-slate-900 shadow-sm transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <span className="truncate font-normal">
                    {formatReadableDate(selectedDate)}
                  </span>
                  <Calendar className="ml-2 h-4 w-4 shrink-0 text-slate-500" />
                </button>
                <input
                  ref={dateInputRef}
                  id="visitDate"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) setSelectedDate(e.target.value);
                  }}
                  tabIndex={-1}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="clinicFilter">Filter Poliklinik</Label>
              <select
                id="clinicFilter"
                value={selectedClinicId}
                onChange={(e) => setSelectedClinicId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="all">Semua Poliklinik</option>
                {clinics.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="search">Cari Antrian / Pasien / Dokter</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  id="search"
                  className="pl-9"
                  placeholder="Misal: UM-001 atau Rina..."
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pemisahan Tab: Daftar Antrian vs Monitor Panggilan */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <Button
          variant={activeTab === "waiting_queue" ? "default" : "outline"}
          onClick={() => setActiveTab("waiting_queue")}
        >
          <ListOrdered className="h-4 w-4" />
          Daftar Antrian Masuk ({waitingQueues.length})
          {unassignedCount > 0 ? (
            <Badge className="ml-1 bg-amber-100 text-amber-800 border-amber-300">
              {unassignedCount} Belum Ada Dokter
            </Badge>
          ) : null}
        </Button>

        <Button
          variant={activeTab === "calls_and_exam" ? "default" : "outline"}
          onClick={() => setActiveTab("calls_and_exam")}
        >
          <Megaphone className="h-4 w-4" />
          Panggilan & Pemeriksaan Dokter ({callAndExamQueues.length})
        </Button>
      </div>

      {activeTab === "waiting_queue" ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Daftar Antrian Masuk — Terbaru di Paling Atas ({waitingQueues.length})
            </CardTitle>
            <CardDescription>
              Pilih dokter yang tersedia pada hari{" "}
              <strong>{getDayOfWeekIndo(selectedDate)}</strong> lalu klik{" "}
              <strong>Tugaskan</strong> agar antrian langsung masuk ke aplikasi
              Mobile Dokter.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {waitingQueues.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                Tidak ada antrian menunggu pada tanggal{" "}
                <strong>{selectedDate}</strong>.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                      <th className="pb-3 pr-4">No. Antrian</th>
                      <th className="pb-3 pr-4">Pasien</th>
                      <th className="pb-3 pr-4">Poliklinik</th>
                      <th className="pb-3 pr-4">Penjamin</th>
                      <th className="pb-3 pr-4">Penugasan Dokter Tersedia</th>
                      <th className="pb-3 pr-4">Status</th>
                      <th className="pb-3 text-right">Aksi Admin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {waitingQueues.map((q) => {
                      const availableDocs = getAvailableDoctorsForQueue(q);
                      const busy = updatingId === q.id;
                      const currentSelection =
                        selectedDoctorDraft[q.id] ?? q.doctorId ?? "";
                      const isCancelled = q.status === "cancelled";

                      return (
                        <tr key={q.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 pr-4 font-mono text-base font-bold text-sky-700">
                            <span className="select-text cursor-text">
                              {q.queueNumber}
                            </span>
                          </td>
                          <td className="py-3.5 pr-4">
                            <div className="font-semibold text-slate-900">
                              {q.patientName}
                            </div>
                            <div className="text-xs text-slate-400">
                              {q.visitDate} ({getDayOfWeekIndo(q.visitDate)})
                            </div>
                            {q.initialComplaint ? (
                              <div className="mt-1 max-w-xs rounded bg-slate-100 px-2 py-1 text-xs text-slate-700">
                                <span className="font-semibold text-slate-500">
                                  Keluhan:{" "}
                                </span>
                                {q.initialComplaint}
                              </div>
                            ) : null}
                          </td>
                          <td className="py-3.5 pr-4 font-medium text-slate-700">
                            {q.clinicName}
                          </td>
                          <td className="py-3.5 pr-4">
                            <PaymentMethodBadge
                              method={q.paymentMethod}
                              bpjsNumber={q.bpjsNumber}
                              showDisclaimer={
                                q.paymentMethod === "bpjs_simulasi"
                              }
                            />
                          </td>
                          <td className="py-3.5 pr-4">
                            {isCancelled ? (
                              <span className="text-xs text-slate-400">-</span>
                            ) : availableDocs.length === 0 ? (
                              <span className="text-xs font-medium text-rose-600">
                                Tidak ada dokter terjadwal hari{" "}
                                {getDayOfWeekIndo(q.visitDate)}
                              </span>
                            ) : (
                              <div className="flex flex-col gap-1.5">
                                <div className="flex items-center gap-2">
                                  <select
                                    value={currentSelection}
                                    onChange={(e) =>
                                      setSelectedDoctorDraft((prev) => ({
                                        ...prev,
                                        [q.id]: e.target.value,
                                      }))
                                    }
                                    className="h-8 min-w-[210px] rounded-md border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                                  >
                                    <option value="">
                                      -- Pilih Dokter Tersedia --
                                    </option>
                                    {availableDocs.map((docSched) => (
                                      <option
                                        key={docSched.doctorId}
                                        value={docSched.doctorId}
                                      >
                                        {docSched.doctorName} (
                                        {docSched.startTime}-{docSched.endTime})
                                      </option>
                                    ))}
                                  </select>
                                  <Button
                                    size="sm"
                                    disabled={busy || !currentSelection}
                                    onClick={() => handleAssignDoctor(q)}
                                  >
                                    <UserCheck className="h-3.5 w-3.5" />
                                    {q.doctorId ? "Ubah" : "Tugaskan"}
                                  </Button>
                                </div>
                                {q.doctorName ? (
                                  <span className="text-[11px] font-semibold text-emerald-700">
                                    Ditugaskan ke: {q.doctorName}
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-semibold text-amber-700">
                                    Menunggu penetapan dokter oleh Admin
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 pr-4">
                            <QueueStatusBadge status={q.status} />
                          </td>
                          <td className="py-3.5 text-right">
                            {!isCancelled ? (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                className="border-rose-200 text-rose-600 hover:bg-rose-50"
                                onClick={() => handleCancelQueue(q)}
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Batalkan
                              </Button>
                            ) : (
                              <span className="text-xs text-slate-400">
                                Dibatalkan
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Stethoscope className="h-4 w-4 text-sky-600" />
              Monitor Panggilan & Pemeriksaan Dokter ({callAndExamQueues.length})
            </CardTitle>
            <CardDescription>
              Pemantauan real-time pasien yang sedang dipanggil, diperiksa, atau
              telah selesai. Seluruh aksi pemanggilan hingga selesai dikendalikan
              langsung oleh Dokter pada aplikasi Mobile.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {callAndExamQueues.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                Belum ada pasien yang dipanggil atau diperiksa dokter pada
                tanggal <strong>{selectedDate}</strong>.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                      <th className="pb-3 pr-4">No. Antrian</th>
                      <th className="pb-3 pr-4">Pasien</th>
                      <th className="pb-3 pr-4">Poliklinik</th>
                      <th className="pb-3 pr-4">Dokter yang Menangani</th>
                      <th className="pb-3 pr-4">Penjamin</th>
                      <th className="pb-3">Status Layanan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {callAndExamQueues.map((q) => (
                      <tr key={q.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 pr-4 font-mono text-base font-bold text-sky-700">
                          <span className="select-text cursor-text">
                            {q.queueNumber}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-slate-900">
                            {q.patientName}
                          </div>
                          {q.initialComplaint ? (
                            <div className="mt-1 max-w-xs text-xs text-slate-600">
                              Keluhan: {q.initialComplaint}
                            </div>
                          ) : null}
                        </td>
                        <td className="py-3.5 pr-4 text-slate-700">
                          {q.clinicName}
                        </td>
                        <td className="py-3.5 pr-4 font-semibold text-slate-800">
                          {q.doctorName || "-"}
                        </td>
                        <td className="py-3.5 pr-4">
                          <PaymentMethodBadge
                            method={q.paymentMethod}
                            bpjsNumber={q.bpjsNumber}
                          />
                        </td>
                        <td className="py-3.5">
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
      )}
    </div>
  );
}
