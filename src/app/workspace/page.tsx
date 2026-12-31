import { Suspense } from "react";
import { WorkspaceClient } from "@/components/WorkspaceClient";
import { Loader2 } from "lucide-react";

export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center gap-2 bg-[#f5f5f3] text-sm text-slate-500 dark:bg-[#111610] dark:text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-600 dark:text-indigo-400" />
          Preparing split-screen auditor…
        </div>
      }
    >
      <WorkspaceClient />
    </Suspense>
  );
}
