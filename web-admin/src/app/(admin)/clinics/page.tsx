"use client";

import React, { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  updateDoc,
} from "firebase/firestore";
import { toast } from "sonner";
import { Building2, Pencil, Plus, Trash2 } from "lucide-react";
import { db } from "@/lib/firebase";
import type { Clinic } from "@/types/meditrack";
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

export default function AdminClinicsPage() {
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingClinic, setEditingClinic] = useState<Clinic | null>(null);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "clinics"), (snap) => {
      const items = snap.docs
        .map((d) => ({ ...(d.data() as Omit<Clinic, "id">), id: d.id }))
        .sort((a, b) => a.name.localeCompare(b.name));
      setClinics(items);
    });
    return () => unsub();
  }, []);

  const openCreateDialog = () => {
    setEditingClinic(null);
    setName("");
    setCode("");
    setIsActive(true);
    setDialogOpen(true);
  };

  const openEditDialog = (clinic: Clinic) => {
    setEditingClinic(clinic);
    setName(clinic.name);
    setCode(clinic.code);
    setIsActive(clinic.isActive);
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    const cleanName = name.trim();
    if (!cleanName || !cleanCode) {
      toast.error("Nama dan Kode Poliklinik wajib diisi.");
      return;
    }

    setSaving(true);
    try {
      if (editingClinic) {
        await updateDoc(doc(db, "clinics", editingClinic.id), {
          name: cleanName,
          code: cleanCode,
          isActive,
        });
        toast.success(`Poliklinik "${cleanName}" berhasil diperbarui.`);
      } else {
        await addDoc(collection(db, "clinics"), {
          name: cleanName,
          code: cleanCode,
          isActive,
        });
        toast.success(`Poliklinik "${cleanName}" (${cleanCode}) berhasil ditambahkan.`);
      }
      setDialogOpen(false);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan poliklinik."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (clinic: Clinic) => {
    try {
      await updateDoc(doc(db, "clinics", clinic.id), {
        isActive: !clinic.isActive,
      });
      toast.success(
        `Status ${clinic.name} diubah menjadi ${
          !clinic.isActive ? "Aktif" : "Nonaktif"
        }.`
      );
    } catch {
      toast.error("Gagal mengubah status poliklinik.");
    }
  };

  const handleDelete = async (clinic: Clinic) => {
    if (!window.confirm(`Hapus poliklinik "${clinic.name}"?`)) return;
    try {
      await deleteDoc(doc(db, "clinics", clinic.id));
      toast.success(`Poliklinik "${clinic.name}" dihapus.`);
    } catch {
      toast.error("Gagal menghapus poliklinik.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Master Data Poliklinik
          </h1>
          <p className="text-sm text-slate-500">
            Kelola daftar poliklinik dan kode prefix nomor antrian harian (contoh:
            UM, GG, PD).
          </p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="h-4 w-4" />
          Tambah Poliklinik
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="h-4 w-4 text-sky-600" />
            Daftar Poliklinik ({clinics.length})
          </CardTitle>
          <CardDescription>
            Poliklinik yang berstatus Aktif akan muncul pada menu Ambil Antrian di
            aplikasi Mobile Pasien.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {clinics.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Belum ada Poliklinik. Klik &quot;Tambah Poliklinik&quot; untuk menambahkan.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                    <th className="pb-3 pr-4">Kode Prefix</th>
                    <th className="pb-3 pr-4">Nama Poliklinik</th>
                    <th className="pb-3 pr-4">Status Layanan</th>
                    <th className="pb-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {clinics.map((clinic) => (
                    <tr key={clinic.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pr-4 font-mono font-bold text-sky-700">
                        {clinic.code}
                      </td>
                      <td className="py-3.5 pr-4 font-semibold text-slate-900">
                        {clinic.name}
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-2.5">
                          <Switch
                            checked={clinic.isActive}
                            onCheckedChange={() => handleToggleActive(clinic)}
                          />
                          <Badge
                            variant={clinic.isActive ? "default" : "secondary"}
                          >
                            {clinic.isActive ? "Aktif" : "Nonaktif"}
                          </Badge>
                        </div>
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditDialog(clinic)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-rose-200 text-rose-600 hover:bg-rose-50"
                            onClick={() => handleDelete(clinic)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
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
          title={editingClinic ? "Edit Poliklinik" : "Tambah Poliklinik Baru"}
          description="Kode poliklinik dipakai sebagai awalan nomor antrian otomatis (misal UM -> UM-001)."
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="clinicName">Nama Poliklinik</Label>
              <Input
                id="clinicName"
                placeholder="Contoh: Poli Anak"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="clinicCode">Kode Poliklinik (2-4 Huruf)</Label>
              <Input
                id="clinicCode"
                placeholder="Contoh: AN"
                maxLength={4}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                required
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Aktifkan Poliklinik
                </p>
                <p className="text-xs text-slate-500">
                  Buka pendaftaran antrian online untuk poliklinik ini
                </p>
              </div>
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
                {saving ? "Menyimpan..." : "Simpan Poliklinik"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
