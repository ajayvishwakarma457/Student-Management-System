
import {
  describe,
  it,
  expect,
  vi,
} from 'vitest';

import {
  render,
  screen,
  within,
} from '@testing-library/react';

import userEvent from
  '@testing-library/user-event';

import {
  DataTable,
  type TableColumn,
} from '../../src/components/tables/DataTable';

interface Student {
  id: string;
  name: string;
  rollNumber: string;
  status: 'ACTIVE' | 'INACTIVE';
}

const students: Student[] = [
  {
    id: 'ST001',
    name: 'Rahul Sharma',
    rollNumber: '101',
    status: 'ACTIVE',
  },
  {
    id: 'ST002',
    name: 'Priya Patel',
    rollNumber: '102',
    status: 'ACTIVE',
  },
  {
    id: 'ST003',
    name: 'Amit Verma',
    rollNumber: '103',
    status: 'INACTIVE',
  },
];

const columns: TableColumn<Student>[] = [
  {
    key: 'name',
    header: 'Student Name',
    render: (student) => student.name,
  },
  {
    key: 'rollNumber',
    header: 'Roll Number',
    render: (student) => student.rollNumber,
  },
  {
    key: 'status',
    header: 'Status',
    render: (student) => student.status,
  },
];

const getRowId = (student: Student) => student.id;

describe('DataTable component', () => {
  it('should render a table', () => {
    render(
      <DataTable
        columns={columns}
        data={students}
        getRowId={getRowId}
      />
    );

    expect(
      screen.getByRole('table')
    ).toBeInTheDocument();
  });

  it('should render column headers', () => {
    render(
      <DataTable
        columns={columns}
        data={students}
        getRowId={getRowId}
      />
    );

    expect(
      screen.getByRole('columnheader', {
        name: 'Student Name',
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('columnheader', {
        name: 'Roll Number',
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('columnheader', {
        name: 'Status',
      })
    ).toBeInTheDocument();
  });

  it('should render all student records', () => {
    render(
      <DataTable
        columns={columns}
        data={students}
        getRowId={getRowId}
      />
    );

    students.forEach((student) => {
      expect(
        screen.getByText(student.name)
      ).toBeInTheDocument();
    });
  });

  it('should render correct cell values', () => {
    render(
      <DataTable
        columns={columns}
        data={students}
        getRowId={getRowId}
      />
    );

    const row = screen.getByRole('row', {
      name: /Rahul Sharma/,
    });

    expect(
      within(row).getByText('101')
    ).toBeInTheDocument();

    expect(
      within(row).getByText('ACTIVE')
    ).toBeInTheDocument();
  });

  it('should handle empty data', () => {
    render(
      <DataTable
        columns={columns}
        data={[]}
        getRowId={getRowId}
        emptyMessage="No students found"
      />
    );

    expect(
      screen.getByText('No students found')
    ).toBeInTheDocument();

    expect(
      screen.queryByText('Rahul Sharma')
    ).not.toBeInTheDocument();
  });

  it('should display a custom empty message', () => {
    render(
      <DataTable
        columns={columns}
        data={[]}
        getRowId={getRowId}
        emptyMessage="No matching records"
      />
    );

    expect(
      screen.getByText('No matching records')
    ).toBeInTheDocument();
  });

  it('should hide records while loading', () => {
    render(
      <DataTable
        columns={columns}
        data={students}
        getRowId={getRowId}
        loading
      />
    );

    expect(
      screen.queryByText('Rahul Sharma')
    ).not.toBeInTheDocument();
  });

  it('should support custom cell rendering', () => {
    const customColumns: TableColumn<Student>[] = [
      {
        key: 'name',
        header: 'Student',
        render: (student) => (
          <strong>{student.name}</strong>
        ),
      },
    ];

    render(
      <DataTable
        columns={customColumns}
        data={students}
        getRowId={getRowId}
      />
    );

    expect(
      screen.getByText('Rahul Sharma').tagName
    ).toBe('STRONG');
  });

  it('should execute the correct row action', async () => {
    const user = userEvent.setup();
    const handleEdit = vi.fn();

    const actionColumns: TableColumn<Student>[] = [
      ...columns,
      {
        key: 'actions',
        header: 'Actions',
        render: (student) => (
          <button
            type="button"
            onClick={() => handleEdit(student.id)}
          >
            Edit
          </button>
        ),
      },
    ];

    render(
      <DataTable
        columns={actionColumns}
        data={students}
        getRowId={getRowId}
      />
    );

    const row = screen.getByRole('row', {
      name: /Rahul Sharma/,
    });

    await user.click(
      within(row).getByRole('button', {
        name: 'Edit',
      })
    );

    expect(handleEdit).toHaveBeenCalledTimes(1);
    expect(handleEdit).toHaveBeenCalledWith('ST001');
  });

  it('should update when data changes', () => {
    const { rerender } = render(
      <DataTable
        columns={columns}
        data={students}
        getRowId={getRowId}
      />
    );

    rerender(
      <DataTable
        columns={columns}
        data={students.slice(0, 1)}
        getRowId={getRowId}
      />
    );

    expect(
      screen.getByText('Rahul Sharma')
    ).toBeInTheDocument();

    expect(
      screen.queryByText('Priya Patel')
    ).not.toBeInTheDocument();
  });

  it('should support an accessible table caption', () => {
    render(
      <DataTable
        columns={columns}
        data={students}
        getRowId={getRowId}
        caption="Student Records"
      />
    );

    expect(
      screen.getByRole('table', {
        name: 'Student Records',
      })
    ).toBeInTheDocument();
  });

  it('should display records after loading completes', () => {
    const { rerender } = render(
      <DataTable
        columns={columns}
        data={students}
        getRowId={getRowId}
        loading
      />
    );

    rerender(
      <DataTable
        columns={columns}
        data={students}
        getRowId={getRowId}
        loading={false}
      />
    );

    expect(
      screen.getByText('Rahul Sharma')
    ).toBeInTheDocument();
  });
});
