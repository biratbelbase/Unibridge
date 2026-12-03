"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  MessageCircle,
  Bell,
  User,
} from "lucide-react";

const navItems = [
  {
    name: "Home",
    href: "/",
    icon: Home,
  },
  {
    name: "Chats",
    href: "/chat",
    icon: MessageCircle,
  },
  {
    name: "Notifications",
    href: "/notifications",
    icon: Bell,
  },
  {
    name: "Profile",
    href: "/profile/me",
    icon: User,
  },
];

export default function BottomNavbar() {
  const pathname = usePathname();

  return (
    <div className="md:hidden fixed bottom-0 left-0 w-full z-50 border-t border-slate-200 bg-white">
      <div className="flex items-center justify-around py-2">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 px-3 py-1 transition ${
                isActive
                  ? "text-sky-600"
                  : "text-slate-500"
              }`}
            >
              <Icon className="w-6 h-6" />
              <span className="text-xs">
                {item.name}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}