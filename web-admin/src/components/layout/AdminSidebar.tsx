"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Building2,
  CalendarClock,
  DatabaseZap,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const isDevMode = process.env.NODE_ENV !== "production";

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, logout } = useAuth();

  const navItems = [
    {
      href: "/dashboard",
      label: "Dashboard Ringkasan",
      icon: LayoutDashboard,
    },
    {
      href: "/queues",
      label: "Manajemen Antrian",
      icon: ListOrdered,
    },
    {
      href: "/clinics",
      label: "Master Poliklinik",
      icon: Building2,
    },
    {
      href: "/schedules",
      label: "Jadwal Dokter",
      icon: CalendarClock,
    },
    {
      href: "/users",
      label: "Akun Dokter & Pasien",
      icon: Users,
    },
    ...(isDevMode
      ? [
          {
            href: "/demo-seed",
            label: "Generate Data Demo",
            icon: DatabaseZap,
            badge: "DEV",
          },
        ]
      : []),
  ];

  const handleSignOut = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="flex h-16 items-center gap-3 border-b border-slate-100 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-600 text-white">
          <Activity className="h-5 w-5" />
        </div>
        <div>
          <p className="text-base font-bold leading-tight text-slate-900">
            MediTrack
          </p>
          <p className="text-[11px] font-medium text-slate-500">
            Admin Rumah Sakit
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-sky-50 text-sky-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className={cn(
                    "h-4 w-4",
                    active ? "text-sky-600" : "text-slate-400"
                  )}
                />
                {item.label}
              </span>
              {"badge" in item && item.badge ? (
                <Badge className="bg-amber-100 text-amber-800 border-amber-200 px-1.5 py-0 text-[10px]">
                  {item.badge}
                </Badge>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-100 p-4">
        <div className="mb-3 rounded-lg bg-slate-50 p-2.5">
          <p className="truncate text-xs font-semibold text-slate-800">
            {profile?.fullName || "Administrator"}
          </p>
          <p className="truncate text-[11px] text-slate-500">
            {profile?.email || "-"}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start text-rose-600 hover:bg-rose-50 hover:text-rose-700"
          onClick={handleSignOut}
        >
          <LogOut className="h-4 w-4" />
          Keluar Sesi
        </Button>
      </div>
    </aside>
  );
}
