export function ModulePlaceholderPage({ title, moduleName, description }) {
  return (
    <div className="card p-6">
      <span className="inline-block rounded-full bg-primary/15 px-3 py-1 text-xs font-medium text-primary">
        {moduleName}
      </span>
      <h2 className="mt-3 text-2xl font-bold text-ink">{title}</h2>
      <p className="mt-2 max-w-xl text-sm text-muted">{description}</p>
    </div>
  );
}
