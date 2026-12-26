import { Link } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  Compass,
  Copy,
  Eye,
  Globe,
  Lock,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Badge, Card, Dropdown, IconButton } from '@/components/ui';
import { BoardMosaic } from '@/components/ui/BoardArt';
import { formatRelativeTime } from '@/utils/formatters';

const PALETTE_CYCLE = ['clay', 'sage', 'mist', 'sand', 'blush'];
const SCENE_PRESETS = [
  ['studio', 'arch', 'botanical'],
  ['botanical', 'ceramics', 'coast'],
  ['coast', 'peaks', 'arch'],
  ['ceramics', 'studio', 'peaks'],
];

function getPlaceholderStyle(boardId = '') {
  let hash = 0;
  for (let i = 0; i < boardId.length; i++) {
    hash = (hash * 31 + boardId.charCodeAt(i)) % 997;
  }
  return {
    palette: PALETTE_CYCLE[hash % PALETTE_CYCLE.length],
    scenes: SCENE_PRESETS[hash % SCENE_PRESETS.length],
  };
}

function buildMenuItems({
  board,
  onOpen,
  onEdit,
  onDuplicate,
  onToggleVisibility,
  onArchive,
  onRestore,
  onDelete,
}) {
  const isArchived = board.status === 'archived';
  const isPublic = board.visibility === 'public';

  return [
    {
      id: 'open',
      label: 'Open editor',
      icon: <Eye className="h-4 w-4" />,
      onClick: () => onOpen?.(board),
    },
    {
      id: 'goals',
      label: 'Goals & discovery',
      icon: <Compass className="h-4 w-4" />,
      onClick: () => onOpen?.(board, 'goals'),
    },
    {
      id: 'edit',
      label: 'Edit details',
      icon: <Pencil className="h-4 w-4" />,
      onClick: () => onEdit?.(board),
    },
    {
      id: 'duplicate',
      label: 'Duplicate',
      icon: <Copy className="h-4 w-4" />,
      onClick: () => onDuplicate?.(board),
    },
    {
      id: 'visibility',
      label: isPublic ? 'Make private' : 'Make public',
      icon: isPublic ? <Lock className="h-4 w-4" /> : <Globe className="h-4 w-4" />,
      onClick: () => onToggleVisibility?.(board),
    },
    { divider: true },
    isArchived
      ? {
          id: 'restore',
          label: 'Restore board',
          icon: <ArchiveRestore className="h-4 w-4" />,
          onClick: () => onRestore?.(board),
        }
      : {
          id: 'archive',
          label: 'Archive board',
          icon: <Archive className="h-4 w-4" />,
          onClick: () => onArchive?.(board),
        },
    {
      id: 'delete',
      label: 'Delete board',
      danger: true,
      icon: <Trash2 className="h-4 w-4" />,
      onClick: () => onDelete?.(board),
    },
  ];
}

function BoardCover({ board }) {
  const placeholder = getPlaceholderStyle(board._id || board.title);

  if (board.coverUrl) {
    return (
      <img
        src={board.coverUrl}
        alt={board.title}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
    );
  }

  return (
    <BoardMosaic
      palette={placeholder.palette}
      scenes={placeholder.scenes}
      label={board.targetYear ? String(board.targetYear) : undefined}
      className="transition-transform duration-300 group-hover:scale-[1.03]"
    />
  );
}

export function BoardCard({
  board,
  viewMode = 'grid',
  onOpen,
  onEdit,
  onDuplicate,
  onToggleVisibility,
  onArchive,
  onRestore,
  onDelete,
  timeZone,
}) {
  const menuItems = buildMenuItems({
    board,
    onOpen,
    onEdit,
    onDuplicate,
    onToggleVisibility,
    onArchive,
    onRestore,
    onDelete,
  });

  const lastEdited = formatRelativeTime(board.lastEditedAt || board.updatedAt, timeZone);
  const themeLabel = `${board.themeCount || 0} ${board.themeCount === 1 ? 'theme' : 'themes'}`;

  if (viewMode === 'list') {
    return (
      <li className="group flex flex-wrap items-center justify-between gap-4 p-4 transition hover:bg-[var(--color-canvas)]/70">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <Link
            to={`/boards/${board._id}/editor`}
            className="h-14 w-20 shrink-0 overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)]"
          >
            <BoardCover board={board} />
          </Link>
          <div className="min-w-0">
            <Link
              to={`/boards/${board._id}/editor`}
              className="vc-focus-ring block truncate rounded text-sm font-semibold text-[var(--color-ink)] hover:text-[var(--color-accent)]"
            >
              {board.title}
            </Link>
            <p className="mt-0.5 truncate text-xs text-[var(--color-muted)]">
              {board.targetYear} &middot; {themeLabel} &middot; {lastEdited}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {board.status === 'archived' && (
            <Badge variant="warning" size="sm">
              Archived
            </Badge>
          )}
          <Badge variant={board.visibility === 'public' ? 'success' : 'neutral'} size="sm">
            {board.visibility === 'public' ? 'Public' : 'Private'}
          </Badge>
          <Dropdown
            items={menuItems}
            trigger={
              <IconButton label={`Actions for ${board.title}`} size="sm">
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            }
          />
        </div>
      </li>
    );
  }

  return (
    <Card interactive className="group flex flex-col">
      <Link
        to={`/boards/${board._id}/editor`}
        className="relative aspect-[16/10] w-full overflow-hidden rounded-t-[var(--radius-xl)] border-b border-[var(--color-border)]"
      >
        <BoardCover board={board} />
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <Badge
            variant={board.visibility === 'public' ? 'success' : 'neutral'}
            size="sm"
            className="bg-white/92 backdrop-blur-xs"
          >
            {board.visibility === 'public' ? (
              <Globe className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Lock className="h-3 w-3" aria-hidden="true" />
            )}
            {board.visibility === 'public' ? 'Public' : 'Private'}
          </Badge>
          {board.status === 'archived' && (
            <Badge variant="warning" size="sm" className="bg-white/92 backdrop-blur-xs">
              Archived
            </Badge>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              to={`/boards/${board._id}/editor`}
              className="vc-focus-ring block truncate rounded text-base font-semibold text-[var(--color-ink)] transition hover:text-[var(--color-accent)]"
            >
              {board.title}
            </Link>
            <p className="mt-0.5 text-xs text-[var(--color-muted)]">Target {board.targetYear}</p>
          </div>

          <Dropdown
            items={menuItems}
            trigger={
              <IconButton label={`Actions for ${board.title}`} size="sm">
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            }
          />
        </div>

        {board.description && (
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--color-muted)]">
            {board.description}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between border-t border-[var(--color-border)] pt-3 text-[11px] text-[var(--color-subtle)]">
          <span>{lastEdited}</span>
          <Link
            to={`/boards/${board._id}`}
            className="vc-focus-ring rounded font-medium text-[var(--color-accent)] hover:underline"
          >
            {themeLabel}
          </Link>
        </div>
      </div>
    </Card>
  );
}

export default BoardCard;
