"use client";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";
import api from "@/lib/axios";

function formatRelativeTime(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return "Just now";
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  return date.toLocaleDateString();
}

export default function Navbar() {
  const router = useRouter();
  const { user, setUser } = useAuth();

  const [query, setQuery] = useState("");
  const isMounted = useRef(false);
  const lastQuery = useRef("");

  // Realtime search filtering logic
  useEffect(() => {
    if (!isMounted.current) {
      isMounted.current = true;
      lastQuery.current = query;
      return;
    }

    // Only trigger if the query actually changed
    if (query === lastQuery.current) return;
    lastQuery.current = query;

    const timeoutId = setTimeout(() => {
      const q = query.trim();
      if (q) {
        router.push(`/search?q=${encodeURIComponent(q)}`);
      } else {
        router.push(`/search`);
      }
    }, 400); // 400ms debounce

    return () => clearTimeout(timeoutId);
  }, [query, router]);

  const handleLogout = async () => {
    try {
      await api.post("/api/auth/logout");
      setUser(null);
      router.replace("/login");
    } catch (err) {
      console.error("Logout failed", err);
    }
  };

  // dropdown states
  const [openCreate, setOpenCreate] = useState(false);
  const [openNotif, setOpenNotif] = useState(false);
  const [openProfile, setOpenProfile] = useState(false);

  const createRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotification();

  const onSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    router.push(`/search?q=${encodeURIComponent(q)}`);
  };

  // Close dropdowns on outside click + Esc (+ optional "/" to focus search)
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;

      if (openCreate && createRef.current && !createRef.current.contains(target)) {
        setOpenCreate(false);
      }
      if (openNotif && notifRef.current && !notifRef.current.contains(target)) {
        setOpenNotif(false);
      }
      if (openProfile && profileRef.current && !profileRef.current.contains(target)) {
        setOpenProfile(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenCreate(false);
        setOpenNotif(false);
        setOpenProfile(false);
      }

      // Optional: press "/" to focus search (no logic change to your app)
      if (e.key === "/" && (e.target as HTMLElement)?.tagName !== "INPUT") {
        e.preventDefault();
        const el = document.getElementById("global-search") as HTMLInputElement | null;
        el?.focus();
      }
    };

    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openCreate, openNotif, openProfile]);

  const openNotifications = () => {
    setOpenCreate(false);
    setOpenProfile(false);
    setOpenNotif((v) => !v);
  };

  const toggleProfile = () => {
    setOpenCreate(false);
    setOpenNotif(false);
    setOpenProfile((v) => !v);
  };

  const leftSection = (
    <Link
      href='/'
      className='group flex items-center gap-3 rounded-2xl px-2 py-1 transition hover:bg-slate-100/70'
    >
      <div className='relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-white'>
        <Image
          src='/images/logo.png'
          alt='Unibridge Logo'
          width={40}
          height={40}
          className='h-full w-full object-contain p-0.5 mix-blend-multiply'
          priority
        />
      </div>
      <div className='hidden leading-tight lg:block'>
        <div className='text-[15px] font-semibold tracking-tight text-slate-900'>
          UniBridge
        </div>
        <div className='text-xs text-slate-500'>Campus community feed</div>
      </div>
    </Link>
  );

  const middleSection = (
    <form onSubmit={onSearchSubmit} className='flex w-full max-w-2xl items-center gap-2'>
      <div className='relative flex-1'>
        <span className='pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400'>
          <SearchIcon />
        </span>
        <input
          id='global-search'
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder='Search posts, blogs, tags…'
          className='w-full rounded-xl border border-slate-200 bg-white/90 py-2 pl-10 pr-12 text-sm text-slate-900 outline-none transition focus:border-sky-300 focus:ring-4 focus:ring-sky-200/50'
        />

        <span className='pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-xl border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-500 md:inline'>
          /
        </span>
      </div>
      <div className='relative' ref={createRef}>
        <button
          type='button'
          title='Create'
          aria-label='Create'
          onClick={() => {
            setOpenNotif(false);
            setOpenProfile(false);
            setOpenCreate((v) => !v);
          }}
          className='inline-flex h-10 items-center gap-1 sm:gap-2 rounded-xl border border-slate-200 bg-sky-700 px-2 sm:px-3 text-xs sm:text-sm font-semibold text-white shadow-sm transition hover:opacity-95'
        >
          <span className='grid h-8 w-8 place-items-center rounded-xl bg-white/0'>
            <PlusIcon />
          </span>
          <span className='inline'>Create</span>
          <span className='text-white/80'>
            <ChevronDownIcon />
          </span>
        </button>

        {openCreate && (
          <div className='absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl'>
            <div className='px-4 py-3'>
              <p className='text-xs font-semibold uppercase tracking-wide text-slate-500'>
                Create
              </p>
            </div>

            <button
              type='button'
              onClick={() => {
                setOpenCreate(false);
                router.push("/create/post");
              }}
              className='w-full px-4 py-3 text-left transition hover:bg-slate-50'
            >
              <div className='flex items-center gap-3'>
                <span className='grid h-10 w-10 place-items-center rounded-2xl bg-sky-50 text-sky-700 ring-1 ring-sky-100'>
                  <PencilIcon />
                </span>
                <div className='flex-1'>
                  <p className='text-sm font-semibold text-slate-900'>Post</p>
                  <p className='text-xs text-slate-500'>Quick update</p>
                </div>
                <span className='text-slate-400'>
                  <ArrowRightIcon />
                </span>
              </div>
            </button>

            <button
              type='button'
              onClick={() => {
                setOpenCreate(false);
                router.push("/create/blog");
              }}
              className='w-full px-4 py-3 text-left transition hover:bg-slate-50'
            >
              <div className='flex items-center gap-3'>
                <span className='grid h-10 w-10 place-items-center rounded-2xl bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100'>
                  <DocIcon />
                </span>
                <div className='flex-1'>
                  <p className='text-sm font-semibold text-slate-900'>Blog</p>
                  <p className='text-xs text-slate-500'>Long-form writing</p>
                </div>
                <span className='text-slate-400'>
                  <ArrowRightIcon />
                </span>
              </div>
            </button>
          </div>
        )}
      </div>
    </form>
  );

  const rightSection = (
    <div className='flex items-center gap-2'>
      {user?.role === "superadmin" && (
        <button
          type='button'
          title='Superadmin Dashboard'
          onClick={() => router.push("/superadmin/users")}
          className='inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 sm:px-4 text-sm font-semibold text-amber-700 shadow-sm transition hover:bg-amber-100 focus:outline-none focus:ring-4 focus:ring-amber-200/50'
        >
          <ShieldIcon />
          <span className='hidden md:inline'>Superadmin Dashboard</span>
        </button>
      )}

      <button
        type='button'
        title='Messages'
        aria-label='Messages'
        onClick={() => router.push("/chat")}
        className='inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white/90 text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-4 focus:ring-sky-200/50'
      >
        <MessageCircleIcon />
      </button>

      <div className='relative' ref={notifRef}>
        <button
          type='button'
          title='Notifications'
          aria-label='Notifications'
          onClick={openNotifications}
          className='relative inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white/90 text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-4 focus:ring-sky-200/50'
        >
          <BellIcon />

          {unreadCount > 0 && (
            <span className='absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white ring-2 ring-white'>
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>

        {openNotif && (
          <div className='absolute right-0 mt-2 w-90 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl'>
            <div className='flex items-center justify-between border-b border-slate-200 px-4 py-3'>
              <div>
                <p className='text-sm font-semibold text-slate-900'>Notifications</p>
                <p className='text-xs text-slate-500'>
                  {unreadCount ? `${unreadCount} unread` : "You're all caught up"}
                </p>
              </div>

              <button
                type='button'
                onClick={markAllAsRead}
                className='rounded-xl px-2 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-50'
              >
                Mark all
              </button>
            </div>

            {notifications.length === 0 ? (
              <div className='px-4 py-6 text-sm text-slate-600'>No notifications</div>
            ) : (
              <div className='max-h-80 overflow-auto'>
                {notifications.map((n) => (
                  <button
                    key={n._id}
                    type='button'
                    onClick={() => {
                      markAsRead(n._id);
                      if (n.link) router.push(n.link);
                    }}
                    className={[
                      "w-full px-4 py-3 text-left transition hover:bg-slate-50",
                      n.isRead ? "bg-white" : "bg-sky-50/50",
                    ].join(" ")}
                  >
                    <div className='flex items-start gap-3'>
                      <span
                        className={[
                          "mt-1 min-h-2.5 min-w-2.5 rounded-full",
                          n.isRead ? "bg-slate-300" : "bg-sky-500",
                        ].join(" ")}
                      />
                      <div className='flex-1'>
                        <p className='text-sm font-medium text-slate-900'>
                          <span className='font-bold'>{n.sender?.name}</span> {n.text}
                        </p>
                        <p className='mt-0.5 text-xs text-slate-500'>
                          {formatRelativeTime(n.createdAt)}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className='relative' ref={profileRef}>
        <button
          type='button'
          title='Profile'
          aria-label='Profile'
          onClick={toggleProfile}
          className='inline-flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white/90 text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-4 focus:ring-sky-200/50'
        >
          {user?.avatar ? (
            <img src={user.avatar} className='h-full w-full object-cover' alt='Profile' />
          ) : (
            <UserIcon />
          )}
        </button>

        {openProfile && (
          <div className='absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white py-2 shadow-xl'>
            <div className='mb-1 flex flex-col border-b border-slate-100 px-4 py-3'>
              <span className='text-sm font-semibold text-slate-900'>My Account</span>
              <span className='text-xs text-slate-500'>Manage your profile</span>
            </div>

            <div className='flex flex-col'>
              {user?.role === "superadmin" && (
                <button
                  type='button'
                  onClick={() => {
                    setOpenProfile(false);
                    router.push("/superadmin/reports");
                  }}
                  className='flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-medium text-amber-600 transition hover:bg-amber-50'
                >
                  <span className='text-amber-500'>
                    <svg
                      className='w-5 h-5'
                      fill='none'
                      viewBox='0 0 24 24'
                      stroke='currentColor'
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        d='M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z'
                      />
                    </svg>
                  </span>
                  Reports
                </button>
              )}

              <button
                type='button'
                onClick={() => {
                  setOpenProfile(false);
                  router.push("/profile/me");
                }}
                className='flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50'
              >
                <span className='text-slate-400'>
                  <UserIcon />
                </span>
                View Profile
              </button>
            </div>

            <div className='mt-1 border-t border-slate-100 pt-1'>
              <button
                type='button'
                onClick={() => {
                  setOpenProfile(false);
                  handleLogout();
                }}
                className='flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-medium text-red-600 transition hover:bg-red-50'
              >
                <span className='text-red-500'>
                  <LogOutIcon />
                </span>
                Log out
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <header className='sticky top-0 z-50 border-b border-slate-200 bg-white'>
      <div className='mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-6 sm:px-8 lg:px-12'>
        {/* Left */}
        <div className='shrink-0'>{leftSection}</div>

        {/* Middle */}
        <div className='flex flex-1 justify-center'>{middleSection}</div>

        {/* Right */}
        <div className='hidden items-center gap-2 md:flex'>{rightSection}</div>
      </div>
    </header>
  );
}

/* ---------- Icons (inline SVG) ---------- */

function SearchIcon() {
  return (
    <svg width='18' height='18' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <path
        d='M21 21l-4.35-4.35m1.6-5.15a7.5 7.5 0 11-15 0 7.5 7.5 0 0115 0z'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
      />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width='18' height='18' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <path
        d='M12 5v14M5 12h14'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
      />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width='18' height='18' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <path
        d='M6 9l6 6 6-6'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
      />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg width='18' height='18' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <path
        d='M9 18l6-6-6-6'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
      />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg width='20' height='20' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <path
        d='M15 17H9m10-2V11a7 7 0 10-14 0v4l-2 2h18l-2-2z'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg width='20' height='20' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <path
        d='M20 21a8 8 0 10-16 0'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
      />
      <path d='M12 13a4 4 0 100-8 4 4 0 000 8z' stroke='currentColor' strokeWidth='2' />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg width='18' height='18' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <path d='M12 20h9' stroke='currentColor' strokeWidth='2' strokeLinecap='round' />
      <path
        d='M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4 12.5-12.5z'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinejoin='round'
      />
    </svg>
  );
}

function DocIcon() {
  return (
    <svg width='18' height='18' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <path
        d='M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinejoin='round'
      />
      <path d='M14 2v6h6' stroke='currentColor' strokeWidth='2' strokeLinejoin='round' />
      <path
        d='M8 13h8M8 17h8'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
      />
    </svg>
  );
}

function LogOutIcon() {
  return (
    <svg width='20' height='20' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <path
        d='M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path
        d='M16 17l5-5-5-5M21 12H9'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );
}

function MessageCircleIcon() {
  return (
    <svg width='20' height='20' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <path
        d='M21 15v4a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2v10z'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width='20' height='20' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
      <path
        d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );
}
