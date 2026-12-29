import { useState } from 'react';

import {
  FileText,
  ChartBar,
} from 'lucide-react';

import { Button } from
  '../../../components/ui';

import StudentResultsView from
  '../components/StudentResultsView';

import StudentReportCardView from
  '../components/StudentReportCardView';

export default function StudentResultsPage() {
  const [mode, setMode] = useState<
    'results' | 'report'
  >('results');

  return (
    <div className="space-y-6">

      <div className="flex flex-wrap gap-3 print:hidden">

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
        <StudentResultsView />
      ) : (
        <StudentReportCardView />
      )}

    </div>
  );
}