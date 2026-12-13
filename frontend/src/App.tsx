import { useState } from 'react';
import { GraduationCap, Moon, Sun } from 'lucide-react';

const statistics = [
  { label: 'Total Students', value: '1,250' },
  { label: 'Total Teachers', value: '48' },
  { label: 'Active Courses', value: '24' },
];

export default function App() {
  const [dark, setDark] = useState(false);

  function toggleTheme() {
    const nextTheme = !dark;

    document.documentElement.classList.toggle(
      'dark',
      nextTheme
    );

    setDark(nextTheme);
  }

  return (
    <main className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto max-w-7xl">

        <header className="mb-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <GraduationCap
              className="size-10 text-primary-600"
              aria-hidden="true"
            />

            <div>
              <h1 className="text-2xl font-bold md:text-3xl">
                Student Management System
              </h1>

              <p className="text-sm text-muted">
                Design System Preview
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? 'Enable light theme' : 'Enable dark theme'}
            className="rounded-button border bg-surface p-3"
          >
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </header>

        <section className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {statistics.map((item) => (
            <article
              key={item.label}
              className="rounded-card border bg-surface p-6 shadow-card"
            >
              <p className="text-sm text-muted">
                {item.label}
              </p>

              <h2 className="mt-2 text-3xl font-bold">
                {item.value}
              </h2>
            </article>
          ))}
        </section>

        <section className="rounded-card border bg-surface p-6 shadow-card">
          <h2 className="mb-4 text-xl font-semibold">
            Button Variants
          </h2>

          <div className="flex flex-wrap gap-3">
            <button className="rounded-button bg-primary-600 px-4 py-2 text-white hover:bg-primary-700">
              Primary
            </button>

            <button className="rounded-button bg-success px-4 py-2 text-white">
              Success
            </button>

            <button className="rounded-button bg-warning px-4 py-2 text-slate-950">
              Warning
            </button>

            <button className="rounded-button bg-danger px-4 py-2 text-white">
              Danger
            </button>

            <button className="rounded-button border px-4 py-2">
              Outline
            </button>

            <button
              disabled
              className="rounded-button bg-primary-600 px-4 py-2 text-white"
            >
              Disabled
            </button>
          </div>
        </section>

        <p className="mt-6 text-sm text-muted">
          Tailwind CSS configured successfully.
        </p>

      </div>
    </main>
  );
}