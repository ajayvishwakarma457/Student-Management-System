import { useState } from 'react';

import {
  FileText,
  ChartBar,
} from 'lucide-react';

import { Button } from
  '../../../components/ui';

import PageLoader from
  '../../../components/common/PageLoader';

import { ErrorState } from
  '../../../components/common/ErrorState';

import StudentResourcePage from
  '../components/StudentResourcePage';

import ReportCard from
  '../../results/components/ReportCard';

import { useStudentReportCard } from
  '../hooks/useStudentPortal';

function StudentReportCardView() {
  const query = useStudentReportCard();

  if (query.isLoading) {
    return <PageLoader />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Unable to load report card"
        message={query.error?.message}

        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  return <ReportCard report={query.data} />;
}

export default function StudentResultsPage() {
  const [mode, setMode] = useState<
    'results' | 'report'
  >('results');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <Button
          variant={
            mode === 'results'
              ? 'primary'
              : 'outline'
          }

          onClick={() => setMode('results')}
        >
          <ChartBar size={16} />
          My Results
        </Button>

        <Button
          variant={
            mode === 'report'
              ? 'primary'
              : 'outline'
          }

          onClick={() => setMode('report')}
        >
          <FileText size={16} />
          My Report Card
        </Button>
      </div>

      {mode === 'results' ? (
        <StudentResourcePage
          resource="results"
          title="My Results"
          description="View your examination results."
        />
      ) : (
        <StudentReportCardView />
      )}
    </div>
  );
}