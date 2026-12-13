import {
  Card,
  CardContent,
  Skeleton,
} from '../../../components/ui';

export default function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="space-y-6"
    >
      <span className="sr-only">
        Loading admin dashboard
      </span>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Card key={index}>
            <CardContent className="space-y-4">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-9 w-24" />
              <Skeleton className="h-3 w-40" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <Card key={index}>
            <CardContent className="space-y-4">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-72 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="space-y-4">
          <Skeleton className="h-6 w-40" />

          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton
              key={index}
              className="h-12 w-full"
            />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}