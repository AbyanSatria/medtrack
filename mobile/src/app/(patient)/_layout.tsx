import React, { useEffect } from "react";
import { TouchableOpacity } from "react-native";
import { Tabs, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { rf, rs } from "@/utils/responsive";

export default function PatientTabsLayout() {
  const { firebaseUser, profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!firebaseUser) {
      router.replace("/(auth)/login");
    } else if (profile?.role === "doctor") {
      router.replace("/(doctor)");
    } else if (profile?.role === "admin") {
      router.replace("/");
    }
  }, [firebaseUser, profile, loading, router]);

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: "#ffffff" },
        headerTitleStyle: { fontWeight: "800", color: "#0f172a", fontSize: rf(17) },
        tabBarActiveTintColor: "#0284c7",
        tabBarInactiveTintColor: "#64748b",
        tabBarStyle: {
          backgroundColor: "#ffffff",
          borderTopColor: "#e2e8f0",
          height: rs(64),
          paddingBottom: rs(8),
          paddingTop: rs(6),
        },
        tabBarLabelStyle: {
          fontSize: rf(11),
          fontWeight: "700",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Beranda & Obat",
          headerTitle: "MediTrack Pasien",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="queue"
        options={{
          title: "Antrian",
          headerTitle: "Daftar & Status Antrian",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="ticket-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "Riwayat",
          headerTitle: "Riwayat Diagnosis & Resep",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="document-text-outline"
              size={size}
              color={String(color)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profil",
          headerTitle: "Profil Pasien",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="take-queue"
        options={{
          href: null,
          headerTitle: "Daftar Antrian Baru",
          tabBarStyle: { display: "none" },
          headerLeft: () => (
            <TouchableOpacity
              onPress={() => router.replace("/(patient)")}
              style={{ marginLeft: 14, padding: 4 }}
            >
              <Ionicons name="arrow-back" size={24} color="#0284c7" />
            </TouchableOpacity>
          ),
        }}
      />
    </Tabs>
  );
}
