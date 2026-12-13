"use client";

import React, { useEffect, useMemo, useState } from "react";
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
  CheckCircle,
  Megaphone,
  Play,
  Search,
  XCircle,
} from "lucide-react";
import { db } from "@/lib/firebase";
import { formatLocalDate } from "@/lib/date";
import {
  QUEUE_STATUS_LABELS,
  type Clinic,
  type QueueItem,
  type QueueStatus,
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
import {
  PaymentMethodBadge,
  QueueStatusBadge,
} from "@/components/shared/StatusBadges";

export default function AdminQueuesPage() {
  const [selectedDate, setSelectedDate] = useState<string>(formatLocalDate());
  const [selectedClinicId, setSelectedClinicId] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [searchKeyword, setSearchKeyword] = useState<string>("");

  const [queues, setQueues] = useState<QueueItem[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    const unsubClinics = onSnapshot(collection(db, "clinics"), (snap) => {
      setClinics(
        snap.docs
          .map((d) => ({ ...(d.data() as Omit<Clinic, "id">), id: d.id }))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
    });
    return () => unsubClinics();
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
        .sort((a, b) => a.queueNumber.localeCompare(b.queueNumber));
      setQueues(list);
    });
    return () => unsub();
  }, [selectedDate]);

  const filteredQueues = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    return queues.filter((q) => {
      if (selectedClinicId !== "all" && q.clinicId !== selectedClinicId) {
        return false;
      }
      if (selectedStatus !== "all" && q.status !== selectedStatus) {
        return false;
      }
      if (kw) {
        const match =
          q.queueNumber.toLowerCase().includes(kw) ||
          q.patientName.toLowerCase().includes(kw) ||
          q.doctorName.toLowerCase().includes(kw) ||
          q.clinicName.toLowerCase().includes(kw);
        if (!match) return false;
      }
      return true;
    });
  }, [queues, selectedClinicId, selectedStatus, searchKeyword]);

  const handleStatusChange = async (queue: QueueItem, nextStatus: QueueStatus) => {
    setUpdatingId(queue.id);
    try {
      await updateDoc(doc(db, "queues", queue.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      toast.success(
        `Antrian ${queue.queueNumber} (${queue.patientName}) diubah ke "${QUEUE_STATUS_LABELS[nextStatus]}".`
      );
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memperbarui status antrian."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Manajemen Antrian Real-Time
        </h1>
        <p className="text-sm text-slate-500">
          Pantau dan kelola pemanggilan pasien per poliklinik secara langsung
          dengan sinkronisasi otomatis ke aplikasi Mobile Pasien & Dokter.
        </p>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="visitDate">Tanggal Kunjungan</Label>
              <Input
                id="visitDate"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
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
              <Label htmlFor="statusFilter">Filter Status</Label>
              <select
                id="statusFilter"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="all">Semua Status</option>
                <option value="waiting">Menunggu</option>
                <option value="called">Dipanggil</option>
                <option value="in_progress">Sedang Diperiksa</option>
                <option value="completed">Selesai</option>
                <option value="cancelled">Dibatalkan</option>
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

      {/* Queue Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Daftar Antrian ({filteredQueues.length})
          </CardTitle>
          <CardDescription>
            Gunakan tombol aksi cepat di sebelah kanan untuk memanggil atau
            memperbarui status layanan pasien.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredQueues.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
              Tidak ada data antrian yang cocok dengan filter pada tanggal{" "}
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
                    <th className="pb-3 pr-4">Dokter yang Menangani</th>
                    <th className="pb-3 pr-4">Penjamin</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3 text-right">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredQueues.map((q) => {
                    const busy = updatingId === q.id;
                    const isTerminal =
                      q.status === "completed" || q.status === "cancelled";

                    return (
                      <tr key={q.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 pr-4 font-mono text-base font-bold text-sky-700">
                          {q.queueNumber}
                        </td>
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-slate-900">
                            {q.patientName}
                          </div>
                          <div className="text-xs text-slate-400">
                            Tanggal: {q.visitDate}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 font-medium text-slate-700">
                          {q.clinicName}
                        </td>
                        <td className="py-3.5 pr-4 font-medium text-slate-800">
                          {q.doctorName}
                        </td>
                        <td className="py-3.5 pr-4">
                          <PaymentMethodBadge
                            method={q.paymentMethod}
                            bpjsNumber={q.bpjsNumber}
                            showDisclaimer={q.paymentMethod === "bpjs_simulasi"}
                          />
                        </td>
                        <td className="py-3.5 pr-4">
                          <QueueStatusBadge status={q.status} />
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy || isTerminal}
                              className="border-sky-200 text-sky-700 hover:bg-sky-50"
                              onClick={() => handleStatusChange(q, "called")}
                            >
                              <Megaphone className="h-3.5 w-3.5" />
                              Panggil
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy || isTerminal}
                              className="border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                              onClick={() =>
                                handleStatusChange(q, "in_progress")
                              }
                            >
                              <Play className="h-3.5 w-3.5" />
                              Mulai Periksa
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy || isTerminal}
                              className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                              onClick={() => handleStatusChange(q, "completed")}
                            >
                              <CheckCircle className="h-3.5 w-3.5" />
                              Selesai
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy || isTerminal}
                              className="border-rose-200 text-rose-600 hover:bg-rose-50"
                              onClick={() => handleStatusChange(q, "cancelled")}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Batalkan
                            </Button>
                          </div>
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
    </div>
  );
}
