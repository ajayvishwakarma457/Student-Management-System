import {
  Badge,
  Dialog,
} from '../../../components/ui';

import PageLoader from
  '../../../components/common/PageLoader';

import { ErrorState } from
  '../../../components/common/ErrorState';

import { useAuditLog } from
  '../hooks/useAuditLogs';

interface Props {
  id: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function AuditLogDetails({
  id,
  open,
  onOpenChange,
}: Props) {
  const query = useAuditLog(open ? id : '');

  const record = query.data;

  const fields = record
    ? [
        ['Event ID', record.id],
        ['Event', record.event],
        ['Actor ID', record.actorId ?? 'Unknown'],
        ['Actor', record.actorName],
        ['Role', record.actorRole],
        ['Resource', record.resource],
        ['Resource ID', record.resourceId ?? 'N/A'],
        [
          'Timestamp (IST)',
          new Date(record.createdAt).toLocaleString(
            'en-IN',
            { timeZone: 'Asia/Kolkata' }
          ),
        ],
      ]
    : [];

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Audit Log Details"
      description="Inspect this security event."
    >
      {query.isLoading ? (
        <PageLoader />
      ) : query.isError ? (
        <ErrorState
          message={query.error.message}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : record ? (
        <div className="max-h-[65vh] space-y-5 overflow-y-auto">
          <div className="flex flex-wrap gap-2">
            <Badge variant={
              record.severity === 'CRITICAL'
                ? 'danger'
                : record.severity === 'WARNING'
                  ? 'warning'
                  : 'info'
            }>
              {record.severity}
            </Badge>

            <Badge variant={
              record.outcome === 'SUCCESS'
                ? 'success'
                : 'danger'
            }>
              {record.outcome}
            </Badge>
          </div>

          <dl className="space-y-3">
            {fields.map(([label, value]) => (
              <div
                key={label}
                className="flex justify-between gap-4 border-b pb-3"
              >
                <dt className="text-sm text-muted">
                  {label}
                </dt>

                <dd className="break-all text-right text-sm font-medium">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="rounded-card border p-4">
            <p className="text-sm text-muted">
              Description
            </p>

            <p className="mt-2">
              {record.description}
            </p>
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}