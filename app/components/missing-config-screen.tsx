import { AlertTriangle, Terminal } from "lucide-react";

interface MissingConfigScreenProps {
  missingVars: string[];
}

export function MissingConfigScreen({ missingVars }: MissingConfigScreenProps) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10 text-ink">
      <section className="w-full max-w-lg rounded-2xl border border-border-warm bg-surface p-6 shadow-sm sm:p-8">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-carry-bg text-carry-ink">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">
          Supabase configuration required
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          This diary app could not connect to its database because the following
          environment {missingVars.length === 1 ? "variable is" : "variables are"}{" "}
          missing:
        </p>

        <ul className="mt-4 space-y-2">
          {missingVars.map((varName) => (
            <li
              key={varName}
              className="flex items-center gap-2 rounded-lg border border-border-warm bg-canvas px-3 py-2 font-mono text-sm text-ink"
            >
              <Terminal className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span>{varName}</span>
            </li>
          ))}
        </ul>

        <div className="mt-6 space-y-2 rounded-xl border border-border-warm bg-canvas/70 p-4 text-sm text-ink-muted">
          <p className="font-medium text-ink">How to fix</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              Copy <code className="font-mono text-xs text-ink">.env.example</code> to{" "}
              <code className="font-mono text-xs text-ink">.env</code> locally (or set
              environment variables in Netlify Site Settings).
            </li>
            <li>
              Paste your Supabase project URL and public <code className="font-mono text-xs text-ink">anon</code> key.
            </li>
            <li>Restart the dev server or trigger a fresh build/deploy.</li>
          </ol>
        </div>
      </section>
    </main>
  );
}
