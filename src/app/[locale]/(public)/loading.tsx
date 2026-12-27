export default function Loading() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-6" aria-busy="true">
      <div className="h-8 w-56 bg-paper-subtle animate-pulse" />
      <div className="h-5 w-full max-w-xl bg-paper-tint animate-pulse" />
      <div className="border-t border-rule pt-6 space-y-3">
        <div className="h-12 w-full bg-paper-tint animate-pulse" />
        <div className="h-12 w-full bg-paper-tint animate-pulse" />
        <div className="h-12 w-full bg-paper-tint animate-pulse" />
      </div>
    </div>
  );
}
