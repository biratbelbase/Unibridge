import Navbar from "@/components/Navbar";
import BottomNavbar from "@/components/layout/bottomBar";
import LeftSidebar from "@/components/layout/LeftSidebar";
import RightSidebar from "@/components/layout/RightSidebar";

export default function FeedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Navbar */}
      <Navbar />

      {/* Main Layout */}
      <div className="w-full flex justify-evenly">
        <div className="grid h-[calc(100vh-72px)] w-full max-w-[1440px] grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)_320px]">
          {/* Left Sidebar */}
          <aside className="hidden lg:block">
            <div className="h-full px-4">
              <LeftSidebar />
            </div>
          </aside>
          {/* Main Content */}
          <section className="min-w-0 h-full overflow-y-auto scrollbar-hide py-6 px-2 sm:px-6 pb-24">
            <div className="mx-auto w-full max-w-5xl">{children}</div>
          </section>

          {/* Right Sidebar */}
          <aside className="hidden lg:block">
            <div className="h-full px-4">
              <RightSidebar />
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile Bottom Navbar */}
      <div className="lg:hidden">
        <BottomNavbar />
      </div>
    </div>
  );
}
