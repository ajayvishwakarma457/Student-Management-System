import {
  Link,
  useLocation,
} from 'react-router-dom';

import {
  ChevronRight,
  Home,
} from 'lucide-react';

import { NAVIGATION } from '../../constants/navigation';

import type { Role } from '../../constants/roles';

interface BreadcrumbsProps {
  role: Role;
}

export default function Breadcrumbs({
  role,
}: BreadcrumbsProps) {
  const { pathname } = useLocation();

  const items = NAVIGATION[role].flatMap(
    (group) => group.items
  );

  const activeItem = items
    .filter(
      (item) =>
        pathname === item.path ||
        pathname.startsWith(`${item.path}/`)
    )
    .sort(
      (a, b) => b.path.length - a.path.length
    )[0];

  const homePath =
    `/${role.toLowerCase()}/dashboard`;

  const remainingSegments = activeItem
    ? pathname
        .slice(activeItem.path.length)
        .split('/')
        .filter(Boolean)
    : [];

  return (
    <nav
      aria-label="Breadcrumb"
      className="mb-5 text-sm"
    >
      <ol className="flex flex-wrap items-center gap-2">
        <li>
          <Link
            to={homePath}
            className="flex items-center gap-1 text-muted hover:text-foreground"
          >
            <Home size={15} />
            Home
          </Link>
        </li>

        {activeItem && (
          <li className="flex items-center gap-2">
            <ChevronRight
              size={14}
              className="text-muted"
              aria-hidden="true"
            />

            {remainingSegments.length > 0 ? (
              <Link
                to={activeItem.path}
                className="text-muted hover:text-foreground"
              >
                {activeItem.label}
              </Link>
            ) : (
              <span
                aria-current="page"
                className="font-medium"
              >
                {activeItem.label}
              </span>
            )}
          </li>
        )}

        {remainingSegments.length > 0 && (
          <li className="flex items-center gap-2">
            <ChevronRight
              size={14}
              className="text-muted"
              aria-hidden="true"
            />

            <span
              aria-current="page"
              className="font-medium capitalize"
            >
              {remainingSegments.at(-1) === 'edit'
                ? 'Edit'
                : remainingSegments.at(-1) === 'create'
                  ? 'Create'
                  : 'Details'}
            </span>
          </li>
        )}
      </ol>
    </nav>
  );
}