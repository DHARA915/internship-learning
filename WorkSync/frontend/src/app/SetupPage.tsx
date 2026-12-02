/** Temporary landing page shown until the first module is built. */
export default function SetupPage() {
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="rounded-2xl bg-card p-8 text-center shadow-card">
        <span className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-primary text-lg font-bold text-primary-foreground">W</span>
        <h1 className="text-lg font-semibold">WorkSync</h1>
        <p className="mt-1 text-xs text-muted-foreground">Project setup complete. Modules will be added here.</p>
      </div>
    </main>
  );
}
