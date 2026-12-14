
import {
  describe,
  it,
  expect,
} from 'vitest';

import {
  render,
  screen,
} from '@testing-library/react';

import { Badge } from
  '../../src/components/ui/Badge';

describe('Badge component', () => {
  it('should render badge text', () => {
    render(<Badge>Pending</Badge>);

    expect(
      screen.getByText('Pending')
    ).toBeInTheDocument();
  });

  it('should support the default variant', () => {
    render(
      <Badge variant="default">
        Pending
      </Badge>
    );

    expect(
      screen.getByText('Pending')
    ).toBeInTheDocument();
  });

  it('should support success variant', () => {
    render(
      <Badge variant="success">
        Active
      </Badge>
    );

    expect(
      screen.getByText('Active')
    ).toBeInTheDocument();
  });

  it('should support warning variant', () => {
    render(
      <Badge variant="warning">
        Incomplete
      </Badge>
    );

    expect(
      screen.getByText('Incomplete')
    ).toBeInTheDocument();
  });

  it('should support danger variant', () => {
    render(
      <Badge variant="danger">
        Inactive
      </Badge>
    );

    expect(
      screen.getByText('Inactive')
    ).toBeInTheDocument();
  });

  it('should support info variant', () => {
    render(
      <Badge variant="info">
        Scheduled
      </Badge>
    );

    expect(
      screen.getByText('Scheduled')
    ).toBeInTheDocument();
  });

  it('should support custom class names', () => {
    render(
      <Badge className="custom-badge">
        Active
      </Badge>
    );

    expect(
      screen.getByText('Active')
    ).toHaveClass('custom-badge');
  });

  it('should forward HTML attributes', () => {
    render(
      <Badge
        id="student-status"
        title="Current student status"
      >
        Active
      </Badge>
    );

    const badge = screen.getByText('Active');

    expect(badge).toHaveAttribute(
      'id',
      'student-status'
    );

    expect(badge).toHaveAttribute(
      'title',
      'Current student status'
    );
  });

  it('should update when props change', () => {
    const { rerender } = render(
      <Badge variant="success">
        Active
      </Badge>
    );

    expect(
      screen.getByText('Active')
    ).toBeInTheDocument();

    rerender(
      <Badge variant="danger">
        Inactive
      </Badge>
    );

    expect(
      screen.getByText('Inactive')
    ).toBeInTheDocument();

    expect(
      screen.queryByText('Active')
    ).not.toBeInTheDocument();
  });

  it('should support React children', () => {
    render(
      <Badge>
        <strong>Completed</strong>
      </Badge>
    );

    expect(
      screen.getByText('Completed')
    ).toBeInTheDocument();
  });
});
