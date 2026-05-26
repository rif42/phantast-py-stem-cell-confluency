export function ResultsPage() {
  return (
    <div className="flex-1 flex items-center justify-center" style={{ backgroundColor: 'var(--bg-primary)' }}>
      <div className="text-center">
        <h1 className="text-xl font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>
          Results
        </h1>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Batch review and export will be available in Phase 4.
        </p>
      </div>
    </div>
  );
}
