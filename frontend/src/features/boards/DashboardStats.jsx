import { Archive, Calendar, FolderKanban, Layers, Sparkles } from 'lucide-react';
import { Card, Skeleton } from '@/components/ui';

export function DashboardStats({ stats, loading = false, targetYear = 2027 }) {
  if (loading && !stats) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {[0, 1, 2, 3, 4].map((idx) => (
          <Card key={idx} padded className="space-y-3">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-8 w-12" />
          </Card>
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: 'Total boards',
      value: stats?.totalBoards ?? 0,
      icon: FolderKanban,
    },
    {
      label: 'Active',
      value: stats?.activeBoards ?? 0,
      icon: Sparkles,
    },
    {
      label: 'Archived',
      value: stats?.archivedBoards ?? 0,
      icon: Archive,
    },
    {
      label: `${stats?.targetYear ?? targetYear} goal`,
      value: stats?.targetYearBoards ?? 0,
      icon: Calendar,
    },
    {
      label: 'Themes',
      value: stats?.totalThemes ?? 0,
      icon: Layers,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
      {cards.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.label} className="p-3.5 xl:p-5">
            <div className="flex items-center justify-between gap-1.5 text-xs text-[var(--color-muted)]">
              <span className="leading-tight">{item.label}</span>
              <Icon className="h-4 w-4 shrink-0 text-[var(--color-subtle)]" aria-hidden="true" />
            </div>
            <p className="mt-2.5 text-2xl font-extrabold text-[var(--color-ink)] tabular-nums sm:text-3xl">
              {item.value}
            </p>
          </Card>
        );
      })}
    </div>
  );
}

export default DashboardStats;
