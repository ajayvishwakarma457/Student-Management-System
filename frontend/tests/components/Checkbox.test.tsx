
import {
  describe,
  it,
  expect,
  vi,
} from 'vitest';

import {
  render,
  screen,
} from '@testing-library/react';

import userEvent from
  '@testing-library/user-event';

import { Checkbox } from
  '../../src/components/ui/Checkbox';

describe('Checkbox component', () => {
  it('should render a checkbox', () => {
    render(<Checkbox label="Active" />);

    expect(
      screen.getByRole('checkbox')
    ).toBeInTheDocument();
  });

  it('should display an accessible label', () => {
    render(
      <Checkbox label="Active Student" />
    );

    expect(
      screen.getByRole('checkbox', {
        name: 'Active Student',
      })
    ).toBeInTheDocument();
  });

  it('should be unchecked by default', () => {
    render(<Checkbox label="Active" />);

    expect(
      screen.getByRole('checkbox')
    ).not.toBeChecked();
  });

  it('should support default checked state', () => {
    render(
      <Checkbox
        label="Active"
        defaultChecked
      />
    );

    expect(
      screen.getByRole('checkbox')
    ).toBeChecked();
  });

  it('should allow checking the checkbox', async () => {
    const user = userEvent.setup();

    render(<Checkbox label="Active" />);

    const checkbox = screen.getByRole('checkbox');

    await user.click(checkbox);

    expect(checkbox).toBeChecked();
  });

  it('should allow unchecking the checkbox', async () => {
    const user = userEvent.setup();

    render(
      <Checkbox
        label="Active"
        defaultChecked
      />
    );

    const checkbox = screen.getByRole('checkbox');

    await user.click(checkbox);

    expect(checkbox).not.toBeChecked();
  });

  it('should call onChange when clicked', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <Checkbox
        label="Active"
        onChange={handleChange}
      />
    );

    await user.click(
      screen.getByRole('checkbox')
    );

    expect(handleChange).toHaveBeenCalledTimes(1);
  });

  it('should prevent interaction when disabled', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <Checkbox
        label="Active"
        disabled
        onChange={handleChange}
      />
    );

    const checkbox = screen.getByRole('checkbox');

    expect(checkbox).toBeDisabled();

    await user.click(checkbox);

    expect(checkbox).not.toBeChecked();
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('should support required fields', () => {
    render(
      <Checkbox
        label="Accept Terms"
        required
      />
    );

    expect(
      screen.getByRole('checkbox')
    ).toBeRequired();
  });

  it('should support controlled checked state', () => {
    const handleChange = vi.fn();

    const { rerender } = render(
      <Checkbox
        label="Active"
        checked={false}
        onChange={handleChange}
      />
    );

    expect(
      screen.getByRole('checkbox')
    ).not.toBeChecked();

    rerender(
      <Checkbox
        label="Active"
        checked={true}
        onChange={handleChange}
      />
    );

    expect(
      screen.getByRole('checkbox')
    ).toBeChecked();
  });

  it('should support custom class names', () => {
    render(
      <Checkbox
        label="Active"
        className="custom-checkbox"
      />
    );

    expect(
      screen.getByRole('checkbox')
    ).toHaveClass('custom-checkbox');
  });

  it('should support keyboard interaction', async () => {
    const user = userEvent.setup();

    render(<Checkbox label="Active" />);

    await user.tab();

    const checkbox = screen.getByRole('checkbox');

    expect(checkbox).toHaveFocus();

    await user.keyboard(' ');

    expect(checkbox).toBeChecked();
  });
});
