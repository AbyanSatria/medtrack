"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createUserWithEmailAndPassword, signOut } from "firebase/auth";
import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { toast } from "sonner";
import { Pencil, UserPlus, Users } from "lucide-react";
import { db, getSecondaryAuth } from "@/lib/firebase";
import { isValidBpjsNumber } from "@/lib/utils";
import type {
  Clinic,
  InsuranceType,
  UserProfile,
  UserRole,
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
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { PaymentMethodBadge } from "@/components/shared/StatusBadges";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [activeTab, setActiveTab] = useState<UserRole>("doctor");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [saving, setSaving] = useState(false);

  // Form states
  const [role, setRole] = useState<UserRole>("doctor");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("Demo1234!");
  const [nik, setNik] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("1990-01-01");
  const [specialization, setSpecialization] = useState("");
  const [clinicId, setClinicId] = useState("");
  const [allergiesInput, setAllergiesInput] = useState("");
  const [insuranceType, setInsuranceType] = useState<InsuranceType>("umum");
  const [bpjsNumber, setBpjsNumber] = useState("");

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, "users"), (snap) => {
      const list = snap.docs
        .map((d) => ({ ...(d.data() as UserProfile), uid: d.id }))
        .sort((a, b) => (a.fullName || "").localeCompare(b.fullName || ""));
      setUsers(list);
    });

    const unsubClinics = onSnapshot(collection(db, "clinics"), (snap) => {
      setClinics(
        snap.docs
          .map((d) => ({ ...(d.data() as Omit<Clinic, "id">), id: d.id }))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
    });

    return () => {
      unsubUsers();
      unsubClinics();
    };
  }, []);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => u.role === activeTab);
  }, [users, activeTab]);

  const openCreateDialog = (targetRole: UserRole) => {
    setEditingUser(null);
    setRole(targetRole);
    setFullName("");
    setEmail("");
    setPassword("Demo1234!");
    setNik("");
    setPhone("");
    setDateOfBirth("1990-01-01");
    setSpecialization(targetRole === "doctor" ? "Dokter Umum" : "");
    setClinicId(clinics[0]?.id || "");
    setAllergiesInput("");
    setInsuranceType("umum");
    setBpjsNumber("");
    setDialogOpen(true);
  };

  const openEditDialog = (user: UserProfile) => {
    setEditingUser(user);
    setRole(user.role);
    setFullName(user.fullName);
    setEmail(user.email);
    setNik(user.nik || "");
    setPhone(user.phone || "");
    setDateOfBirth(user.dateOfBirth || "1990-01-01");
    setSpecialization(user.specialization || "");
    setClinicId(user.clinicId || clinics[0]?.id || "");
    setAllergiesInput(
      Array.isArray(user.allergies) ? user.allergies.join(", ") : ""
    );
    setInsuranceType(user.insuranceType || "umum");
    setBpjsNumber(user.bpjsNumber || "");
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (role === "patient" && insuranceType === "bpjs_simulasi") {
      if (!isValidBpjsNumber(bpjsNumber)) {
        toast.error("Nomor Simulasi BPJS wajib tepat 13 digit angka.");
        return;
      }
    }

    const selectedClinic = clinics.find((c) => c.id === clinicId);
    if (role === "doctor" && !selectedClinic) {
      toast.error("Pilih Poliklinik tempat dokter bertugas.");
      return;
    }

    const allergies = allergiesInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      if (editingUser) {
        await updateDoc(doc(db, "users", editingUser.uid), {
          fullName: fullName.trim(),
          nik: nik.trim(),
          phone: phone.trim(),
          dateOfBirth,
          allergies,
          insuranceType: role === "patient" ? insuranceType : "umum",
          bpjsNumber:
            role === "patient" && insuranceType === "bpjs_simulasi"
              ? bpjsNumber.trim()
              : null,
          specialization:
            role === "doctor" ? specialization.trim() || "Dokter Umum" : null,
          clinicId: role === "doctor" ? selectedClinic?.id || null : null,
          clinicName: role === "doctor" ? selectedClinic?.name || null : null,
        });
        toast.success(`Profil ${fullName} berhasil diperbarui.`);
      } else {
        if (password.length < 6) {
          toast.error("Kata sandi minimal 6 karakter.");
          setSaving(false);
          return;
        }
        const secondaryAuth = await getSecondaryAuth();
        const cred = await createUserWithEmailAndPassword(
          secondaryAuth,
          email.trim(),
          password
        );
        const newUid = cred.user.uid;
        await signOut(secondaryAuth);

        await setDoc(doc(db, "users", newUid), {
          uid: newUid,
          email: email.trim(),
          fullName: fullName.trim(),
          role,
          nik: nik.trim() || "-",
          phone: phone.trim() || "-",
          dateOfBirth,
          allergies,
          insuranceType: role === "patient" ? insuranceType : "umum",
          bpjsNumber:
            role === "patient" && insuranceType === "bpjs_simulasi"
              ? bpjsNumber.trim()
              : null,
          specialization:
            role === "doctor" ? specialization.trim() || "Dokter Umum" : null,
          clinicId: role === "doctor" ? selectedClinic?.id || null : null,
          clinicName: role === "doctor" ? selectedClinic?.name || null : null,
          createdAt: serverTimestamp(),
        });

        toast.success(`Akun ${role} "${fullName}" berhasil dibuat.`);
      }
      setDialogOpen(false);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan data pengguna."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Manajemen Akun Dokter, Pasien & Admin
          </h1>
          <p className="text-sm text-slate-500">
            Kelola akun pengguna, spesialisasi & poliklinik dokter, serta
            riwayat alergi pasien.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => openCreateDialog("patient")}>
            <UserPlus className="h-4 w-4" />
            Tambah Pasien
          </Button>
          <Button onClick={() => openCreateDialog("doctor")}>
            <UserPlus className="h-4 w-4" />
            Tambah Dokter
          </Button>
        </div>
      </div>

      {/* Role Filter Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-2">
        {(
          [
            { key: "doctor", label: "Dokter" },
            { key: "patient", label: "Pasien" },
            { key: "admin", label: "Administrator" },
          ] as const
        ).map((tab) => {
          const count = users.filter((u) => u.role === tab.key).length;
          return (
            <Button
              key={tab.key}
              variant={activeTab === tab.key ? "default" : "ghost"}
              size="sm"
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label} ({count})
            </Button>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4 text-sky-600" />
            Daftar{" "}
            {activeTab === "doctor"
              ? "Dokter & Penugasan Poliklinik"
              : activeTab === "patient"
              ? "Pasien Terdaftar"
              : "Administrator"}{" "}
            ({filteredUsers.length})
          </CardTitle>
          <CardDescription>
            {activeTab === "doctor"
              ? "Setiap dokter ditautkan dengan Poliklinik agar muncul pada antrian & rekam medis."
              : "Data alergi pasien otomatis tampil sebagai peringatan merah pada layar pemeriksaan dokter."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredUsers.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Belum ada pengguna dengan role {activeTab}.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                    <th className="pb-3 pr-4">Nama Lengkap</th>
                    <th className="pb-3 pr-4">Email & Telepon</th>
                    {activeTab === "doctor" ? (
                      <>
                        <th className="pb-3 pr-4">Poliklinik</th>
                        <th className="pb-3 pr-4">Spesialisasi</th>
                      </>
                    ) : null}
                    {activeTab === "patient" ? (
                      <>
                        <th className="pb-3 pr-4">Penjamin</th>
                        <th className="pb-3 pr-4">Riwayat Alergi Obat</th>
                      </>
                    ) : null}
                    <th className="pb-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => (
                    <tr key={u.uid} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pr-4">
                        <div className="font-semibold text-slate-900">
                          {u.fullName}
                        </div>
                        <div className="text-xs text-slate-400">
                          NIK:{" "}
                          <span className="select-text cursor-text">
                            {u.nik || "-"}
                          </span>
                          {u.dateOfBirth ? ` • Lahir: ${u.dateOfBirth}` : ""}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="select-text cursor-text text-slate-800">
                          {u.email}
                        </div>
                        <div className="select-text cursor-text text-xs text-slate-500">
                          {u.phone || "-"}
                        </div>
                      </td>
                      {activeTab === "doctor" ? (
                        <>
                          <td className="py-3.5 pr-4">
                            <Badge
                              variant="outline"
                              className="border-sky-200 bg-sky-50 text-sky-800"
                            >
                              {u.clinicName || "Belum Ditugaskan"}
                            </Badge>
                          </td>
                          <td className="py-3.5 pr-4 text-slate-700">
                            {u.specialization || "-"}
                          </td>
                        </>
                      ) : null}
                      {activeTab === "patient" ? (
                        <>
                          <td className="py-3.5 pr-4">
                            <PaymentMethodBadge
                              method={u.insuranceType || "umum"}
                              bpjsNumber={u.bpjsNumber}
                            />
                          </td>
                          <td className="py-3.5 pr-4">
                            {Array.isArray(u.allergies) &&
                            u.allergies.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {u.allergies.map((al) => (
                                  <Badge
                                    key={al}
                                    variant="destructive"
                                    className="text-[11px]"
                                  >
                                    {al}
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">
                                Tidak ada alergi
                              </span>
                            )}
                          </td>
                        </>
                      ) : null}
                      <td className="py-3.5 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEditDialog(u)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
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
          title={
            editingUser
              ? `Edit Profil ${editingUser.fullName}`
              : `Tambah Akun ${role === "doctor" ? "Dokter" : "Pasien"} Baru`
          }
          description="Akun baru dapat langsung digunakan untuk login di aplikasi Mobile MediTrack."
        >
          <form onSubmit={handleSave} className="space-y-3.5">
            {!editingUser ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Role Pengguna</Label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm"
                  >
                    <option value="doctor">Dokter (Mobile)</option>
                    <option value="patient">Pasien (Mobile)</option>
                    <option value="admin">Admin (Web)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Kata Sandi Awal</Label>
                  <Input
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
            ) : null}

            <div className="space-y-1">
              <Label>Nama Lengkap (Beserta Gelar bila Dokter)</Label>
              <Input
                placeholder={
                  role === "doctor"
                    ? "Contoh: dr. Andi Pratama"
                    : "Contoh: Rina Wulandari"
                }
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            {!editingUser ? (
              <div className="space-y-1">
                <Label>Email Login</Label>
                <Input
                  type="email"
                  placeholder="nama@meditrack.id"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>NIK</Label>
                <Input
                  placeholder="16 digit NIK"
                  value={nik}
                  onChange={(e) => setNik(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>No. Telepon</Label>
                <Input
                  placeholder="0812xxxxxxxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Tanggal Lahir</Label>
              <Input
                type="date"
                value={dateOfBirth}
                max={new Date().toISOString().split("T")[0]}
                onChange={(e) => setDateOfBirth(e.target.value)}
                required
              />
            </div>

            {role === "doctor" ? (
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-sky-100 bg-sky-50/50 p-3">
                <div className="space-y-1">
                  <Label>Poliklinik Bertugas</Label>
                  <select
                    value={clinicId}
                    onChange={(e) => setClinicId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm"
                    required
                  >
                    <option value="">-- Pilih Poli --</option>
                    {clinics.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Spesialisasi</Label>
                  <Input
                    placeholder="Dokter Umum / Sp.PD"
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    required
                  />
                </div>
              </div>
            ) : null}

            {role === "patient" ? (
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <div className="space-y-1">
                  <Label>Riwayat Alergi Obat (pisahkan dengan koma)</Label>
                  <Input
                    placeholder="Contoh: Penisilin, Aspirin (kosongkan jika tidak ada)"
                    value={allergiesInput}
                    onChange={(e) => setAllergiesInput(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Jenis Penjamin</Label>
                    <select
                      value={insuranceType}
                      onChange={(e) =>
                        setInsuranceType(e.target.value as InsuranceType)
                      }
                      className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm"
                    >
                      <option value="umum">Umum (Default)</option>
                      <option value="bpjs_simulasi">Simulasi BPJS</option>
                    </select>
                  </div>

                  {insuranceType === "bpjs_simulasi" ? (
                    <div className="space-y-1">
                      <Label>Nomor Dummy BPJS (13 Digit)</Label>
                      <Input
                        maxLength={13}
                        placeholder="0001234567891"
                        value={bpjsNumber}
                        onChange={(e) =>
                          setBpjsNumber(e.target.value.replace(/\D/g, ""))
                        }
                        required
                      />
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan Akun"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
