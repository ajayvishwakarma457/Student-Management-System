import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Avatar,
  Badge,
} from '../../../components/ui';

import {
  DataTable,
  type TableColumn,
} from '../../../components/tables/DataTable';

import type {
  RecentStudent,
} from '../types/dashboard.types';

const columns: TableColumn<RecentStudent>[] = [
  {
    key: 'name',
    header: 'Student',
    render: (student) => (
      <div className="flex items-center gap-3">
        <Avatar name={student.name} />

        <div>
          <p className="font-medium">
            {student.name}
          </p>

          <p className="text-xs text-muted">
            {student.id}
          </p>
        </div>
      </div>
    ),
  },
  {
    key: 'course',
    header: 'Course',
    render: (student) => student.course,
  },
  {
    key: 'status',
    header: 'Status',
    render: (student) => (
      <Badge
        variant={
          student.status === 'ACTIVE'
            ? 'success'
            : 'danger'
        }
      >
        {student.status}
      </Badge>
    ),
  },
  {
    key: 'registeredAt',
    header: 'Registered',
    render: (student) => student.registeredAt,
  },
];

interface RecentStudentsProps {
  data: RecentStudent[];
}

export default function RecentStudents({
  data,
}: RecentStudentsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Students</CardTitle>
      </CardHeader>

      <CardContent>
        <DataTable
          columns={columns}
          data={data}
          getRowId={(student) => student.id}
          caption="Recently registered students"
          emptyMessage="No recent students"
        />
      </CardContent>
    </Card>
  );
}