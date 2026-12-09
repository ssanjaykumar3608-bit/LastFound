import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-6">
      <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm text-center space-y-3">
        <h2 className="text-lg font-bold tracking-tight">Case Not Found</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          The requested page or case route does not exist.
        </p>
        <Link
          href="/"
          className="inline-block px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
        >
          Return to Detective Dashboard
        </Link>
      </div>
    </div>
  );
}
