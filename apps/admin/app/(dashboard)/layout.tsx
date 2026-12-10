import { RoleGate } from '@/components/RoleGate';
import { Sidebar } from '@/components/Sidebar';
import { Topbar } from '@/components/Topbar';

export default function DashboardLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="flex min-h-screen items-start">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="mx-auto flex w-full max-w-7xl flex-col gap-g6 px-g6 pb-g8 pt-g5">
          <RoleGate>{children}</RoleGate>
        </main>
      </div>
    </div>
  );
}
