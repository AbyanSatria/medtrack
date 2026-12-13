import React, { useEffect } from "react";
import { Stack, useRouter } from "expo-router";
import { useAuth } from "@/context/AuthContext";

export default function DoctorStackLayout() {
  const { firebaseUser, profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!firebaseUser) {
      router.replace("/(auth)/login");
    } else if (profile?.role === "patient") {
      router.replace("/(patient)");
    } else if (profile?.role === "admin") {
      router.replace("/");
    }
  }, [firebaseUser, profile, loading, router]);

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: "#ffffff" },
        headerTitleStyle: { fontWeight: "800", color: "#0f172a" },
        headerTintColor: "#0284c7",
      }}
    >
      <Stack.Screen
        name="index"
        options={{ title: "MediTrack Dokter — Antrian Hari Ini" }}
      />
      <Stack.Screen
        name="examine/[queueId]"
        options={{ title: "Pemeriksaan & Resep Terstruktur" }}
      />
      <Stack.Screen
        name="profile"
        options={{ title: "Profil & Jadwal Praktik Dokter" }}
      />
    </Stack>
  );
}
