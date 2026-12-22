"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { toast } from "sonner";
import { CalendarClock, CheckSquare, Pencil, Plus, Square, Trash2 } from "lucide-react";
import { db } from "@/lib/firebase";
import {
  DAYS_OF_WEEK,
  type Clinic,
  type DayOfWeek,
  type DoctorSchedule,
  type UserProfile,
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
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent } from "@/components/ui/dialog";

const WEEKDAYS: DayOfWeek[] = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"];

export default function AdminSchedulesPage() {
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [doctors, setDoctors] = useState<UserProfile[]>([]);

  const [filterClinicId, setFilterClinicId] = useState<string>("all");
  const [filterDay, setFilterDay] = useState<string>("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<DoctorSchedule | null>(null);
  const [doctorId, setDoctorId] = useState("");
  const [clinicId, setClinicId] = useState("");
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>("Senin");
  const [selectedDays, setSelectedDays] = useState<DayOfWeek[]>(["Senin"]);
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("15:00");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubSchedules = onSnapshot(
      collection(db, "doctor_schedules"),
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            ...(d.data() as Omit<DoctorSchedule, "id">),
            id: d.id,
          }))
          .sort((a, b) => {
            const c = a.clinicName.localeCompare(b.clinicName);
            if (c !== 0) return c;
            const dName = a.doctorName.localeCompare(b.doctorName);
            if (dName !== 0) return dName;
            return (
              DAYS_OF_WEEK.indexOf(a.dayOfWeek) -
              DAYS_OF_WEEK.indexOf(b.dayOfWeek)
            );
          });
        setSchedules(list);
      }
    );

    const unsubClinics = onSnapshot(collection(db, "clinics"), (snap) => {
      setClinics(
        snap.docs
          .map((d) => ({ ...(d.data() as Omit<Clinic, "id">), id: d.id }))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
    });

    const unsubDoctors = onSnapshot(
      query(collection(db, "users"), where("role", "==", "doctor")),
      (snap) => {
        setDoctors(
          snap.docs
            .map((d) => ({ ...(d.data() as UserProfile), uid: d.id }))
            .sort((a, b) => a.fullName.localeCompare(b.fullName))
        );
      }
    );

    return () => {
      unsubSchedules();
      unsubClinics();
      unsubDoctors();
    };
  }, []);

  const filteredSchedules = useMemo(() => {
    return schedules.filter((s) => {
      if (filterClinicId !== "all" && s.clinicId !== filterClinicId)
        return false;
      if (filterDay !== "all" && s.dayOfWeek !== filterDay) return false;
      return true;
    });
  }, [schedules, filterClinicId, filterDay]);

  const openCreate = () => {
    setEditingItem(null);
    const firstDoctor = doctors[0];
    setDoctorId(firstDoctor?.uid || "");
    setClinicId(firstDoctor?.clinicId || clinics[0]?.id || "");
    setSelectedDays([...WEEKDAYS]);
    setStartTime("08:00");
    setEndTime("15:00");
    setIsActive(true);
    setDialogOpen(true);
  };

  const openEdit = (item: DoctorSchedule) => {
    setEditingItem(item);
    setDoctorId(item.doctorId);
    setClinicId(item.clinicId);
    setDayOfWeek(item.dayOfWeek);
    setSelectedDays([item.dayOfWeek]);
    setStartTime(item.startTime);
    setEndTime(item.endTime);
    setIsActive(item.isActive);
    setDialogOpen(true);
  };

  const handleDoctorSelect = (nextDoctorId: string) => {
    setDoctorId(nextDoctorId);
    const docObj = doctors.find((d) => d.uid === nextDoctorId);
    if (docObj?.clinicId) {
      setClinicId(docObj.clinicId);
    }
  };

  const toggleDay = (day: DayOfWeek) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const docObj = doctors.find((d) => d.uid === doctorId);
    const clinicObj = clinics.find((c) => c.id === clinicId);
    if (!docObj || !clinicObj) {
      toast.error("Pilih Dokter dan Poliklinik terlebih dahulu.");
      return;
    }

    if (!editingItem && selectedDays.length === 0) {
      toast.error("Pilih minimal 1 hari praktik pada checklist.");
      return;
    }

    setSaving(true);
    try {
      if (editingItem) {
        await updateDoc(doc(db, "doctor_schedules", editingItem.id), {
          doctorId: docObj.uid,
          doctorName: docObj.fullName,
          clinicId: clinicObj.id,
          clinicName: clinicObj.name,
          dayOfWeek,
          startTime,
          endTime,
          isActive,
        });
        toast.success("Jadwal dokter berhasil diperbarui.");
      } else {
        // Simpan seluruh hari yang dicentang secara atomik dalam 1 writeBatch
        const batch = writeBatch(db);
        const orderedDays = DAYS_OF_WEEK.filter((d) =>
          selectedDays.includes(d)
        );
        for (const day of orderedDays) {
          const ref = doc(collection(db, "doctor_schedules"));
          batch.set(ref, {
            doctorId: docObj.uid,
            doctorName: docObj.fullName,
            clinicId: clinicObj.id,
            clinicName: clinicObj.name,
            dayOfWeek: day,
            startTime,
            endTime,
            isActive,
          });
        }
        await batch.commit();
        toast.success(
          `${orderedDays.length} jadwal praktik ${docObj.fullName} (${orderedDays.join(
            ", "
          )}) berhasil disimpan.`
        );
      }
      setDialogOpen(false);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan jadwal dokter."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item: DoctorSchedule) => {
    try {
      await updateDoc(doc(db, "doctor_schedules", item.id), {
        isActive: !item.isActive,
      });
    } catch {
      toast.error("Gagal memperbarui status jadwal.");
    }
  };

  const handleDelete = async (item: DoctorSchedule) => {
    if (
      !window.confirm(
        `Hapus jadwal ${item.doctorName} (${item.clinicName} - ${item.dayOfWeek})?`
      )
    ) {
      return;
    }
    try {
      await deleteDoc(doc(db, "doctor_schedules", item.id));
      toast.success("Jadwal dokter dihapus.");
    } catch {
      toast.error("Gagal menghapus jadwal dokter.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Manajemen Jadwal Praktik Dokter
          </h1>
          <p className="text-sm text-slate-500">
            Atur ketersediaan jadwal harian dokter per poliklinik (dapat
            memilih beberapa hari sekaligus melalui checklist).
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Tambah Jadwal Praktik
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Filter Poliklinik</Label>
              <select
                value={filterClinicId}
                onChange={(e) => setFilterClinicId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm"
              >
                <option value="all">Semua Poliklinik</option>
                {clinics.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Filter Hari Praktik</Label>
              <select
                value={filterDay}
                onChange={(e) => setFilterDay(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm"
              >
                <option value="all">Semua Hari (Senin - Minggu)</option>
                {DAYS_OF_WEEK.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarClock className="h-4 w-4 text-sky-600" />
            Daftar Jadwal Dokter ({filteredSchedules.length})
          </CardTitle>
          <CardDescription>
            Jadwal aktif di sini menjadi dasar ketersediaan dokter saat Admin
            menugaskan dokter pada antrian pasien.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredSchedules.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Belum ada jadwal praktik yang cocok dengan filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                    <th className="pb-3 pr-4">Nama Dokter</th>
                    <th className="pb-3 pr-4">Poliklinik</th>
                    <th className="pb-3 pr-4">Hari</th>
                    <th className="pb-3 pr-4">Jam Praktik</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSchedules.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4 font-semibold text-slate-900">
                        {s.doctorName}
                      </td>
                      <td className="py-3 pr-4 text-slate-700">
                        {s.clinicName}
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-800">
                        {s.dayOfWeek}
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-slate-700">
                        {s.startTime} - {s.endTime} WIB
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={s.isActive}
                            onCheckedChange={() => handleToggle(s)}
                          />
                          <Badge variant={s.isActive ? "default" : "secondary"}>
                            {s.isActive ? "Aktif" : "Libur"}
                          </Badge>
                        </div>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEdit(s)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-rose-200 text-rose-600 hover:bg-rose-50"
                            onClick={() => handleDelete(s)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          title={editingItem ? "Edit Jadwal Dokter" : "Tambah Jadwal Dokter"}
          description={
            editingItem
              ? "Perbarui jadwal praktik dokter untuk hari terpilih."
              : "Centang satu atau beberapa hari praktik sekaligus untuk dokter ini."
          }
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Dokter Pemeriksa</Label>
              <select
                value={doctorId}
                onChange={(e) => handleDoctorSelect(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm"
                required
              >
                <option value="">-- Pilih Dokter --</option>
                {doctors.map((d) => (
                  <option key={d.uid} value={d.uid}>
                    {d.fullName} {d.clinicName ? `(${d.clinicName})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>Poliklinik</Label>
              <select
                value={clinicId}
                onChange={(e) => setClinicId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm"
                required
              >
                <option value="">-- Pilih Poliklinik --</option>
                {clinics.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            {editingItem ? (
              <div className="space-y-1.5">
                <Label>Hari Praktik</Label>
                <select
                  value={dayOfWeek}
                  onChange={(e) => setDayOfWeek(e.target.value as DayOfWeek)}
                  className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm"
                >
                  {DAYS_OF_WEEK.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label>
                    Pilih Hari Praktik ({selectedDays.length} hari dipilih)
                  </Label>
                  <div className="flex gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-xs"
                      onClick={() => setSelectedDays([...WEEKDAYS])}
                    >
                      Senin–Jumat
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-xs"
                      onClick={() => setSelectedDays([...DAYS_OF_WEEK])}
                    >
                      Semua Hari
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs text-slate-500"
                      onClick={() => setSelectedDays([])}
                    >
                      Reset
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {DAYS_OF_WEEK.map((day) => {
                    const checked = selectedDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors ${
                          checked
                            ? "border-sky-500 bg-sky-50 text-sky-800"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="h-4 w-4 shrink-0 text-sky-600" />
                        ) : (
                          <Square className="h-4 w-4 shrink-0 text-slate-400" />
                        )}
                        <span>{day}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Jam Mulai</Label>
                <Input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Jam Selesai</Label>
                <Input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
              <span className="text-sm font-medium text-slate-800">
                Jadwal Aktif
              </span>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving
                  ? "Menyimpan..."
                  : editingItem
                  ? "Simpan Perubahan"
                  : `Simpan ${selectedDays.length} Jadwal`}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
