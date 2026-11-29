import { Suspense } from "react";
import { BottomNav, Sidebar } from "@/components/app-nav";
import { ToastProvider } from "@/components/toast";
import {
  QuickAddDialog,
  QuickAddProvider,
} from "@/components/transactions/quick-add";
import { getTransactionFormContext } from "@/server/queries/quick-entry";

/** Hộp thoại thêm nhanh dùng được ở mọi trang; dữ liệu tải riêng để không chặn nội dung trang. */
async function QuickAddLoader() {
  return <QuickAddDialog ctx={await getTransactionFormContext()} />;
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <ToastProvider>
      <QuickAddProvider>
        <Sidebar />
        <main className="mx-auto max-w-5xl px-4 pt-6 pb-28 md:pb-10 md:pl-72">
          {children}
        </main>
        <BottomNav />
        <Suspense fallback={null}>
          <QuickAddLoader />
        </Suspense>
      </QuickAddProvider>
    </ToastProvider>
  );
}
