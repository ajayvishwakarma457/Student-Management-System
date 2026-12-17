import { useNavigate } from 'react-router-dom';

import {
  UserPlus,
  GraduationCap,
  BookOpen,
  FilePlus,
  CalendarCheck,
  ClipboardList,
} from 'lucide-react';

import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '../../../components/ui';

import { NAVIGATION } from '../../../constants/navigation';

import { ROLES } from '../../../constants/roles';

const actions = [
  {
    label: 'Add Student',
    path: '/admin/students/create',
    modulePath: '/admin/students',
    icon: UserPlus,
  },
  {
    label: 'Add Teacher',
    path: '/admin/teachers/create',
    modulePath: '/admin/teachers',
    icon: GraduationCap,
  },
  {
    label: 'Create Course',
    path: '/admin/courses',
    openCreate: true,
    modulePath: '/admin/courses',
    icon: BookOpen,
  },
  {
    label: 'Schedule Exam',
    path: '/admin/exams',
    openCreate: true,
    modulePath: '/admin/exams',
    icon: FilePlus,
  },
  {
    label: 'Mark Attendance',
    path: '/admin/attendance',
    modulePath: '/admin/attendance',
    icon: CalendarCheck,
  },
  {
    label: 'Create Enrollment',
    path: '/admin/enrollments',
    openCreate: true,
    modulePath: '/admin/enrollments',
    icon: ClipboardList,
  },
];

export default function QuickActions() {
  const navigate = useNavigate();

  const navigationItems = NAVIGATION[ROLES.ADMIN]
    .flatMap((group) => group.items);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick Actions</CardTitle>
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {actions.map((action) => {
            const Icon = action.icon;

            const enabled = navigationItems.some(
              (item) =>
                item.path === action.modulePath &&
                item.enabled
            );

            return (
              <Button
                key={action.path}
                variant="outline"
                disabled={!enabled}
                title={
                  enabled
                    ? action.label
                    : 'Coming soon'
                }
                onClick={() =>
                  navigate(
                    action.path,
                    action.openCreate
                      ? { state: { openCreate: true } }
                      : undefined
                  )
                }
                className="h-auto flex-col gap-2 whitespace-normal py-4"
              >
                <Icon
                  size={24}
                  className="text-primary-600"
                />

                <span>{action.label}</span>
              </Button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}