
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

import { Select } from
  '../../src/components/ui/Select';

const options = [
  {
    label: 'Computer Science',
    value: 'CS',
  },
  {
    label: 'Mathematics',
    value: 'MA',
  },
  {
    label: 'Web Development',
    value: 'WD',
  },
];

describe('Select component', () => {
  it('should render a select field', () => {
    render(<Select options={options} />);

    expect(
      screen.getByRole('combobox')
    ).toBeInTheDocument();
  });

  it('should render all options', () => {
    render(<Select options={options} />);

    options.forEach((option) => {
      expect(
        screen.getByRole('option', {
          name: option.label,
        })
      ).toHaveValue(option.value);
    });
  });

  it('should display placeholder text', () => {
    render(
      <Select
        options={options}
        placeholder="Select course"
      />
    );

    expect(
      screen.getByRole('option', {
        name: 'Select course',
      })
    ).toBeInTheDocument();
  });

  it('should allow selecting an option', async () => {
    const user = userEvent.setup();

    render(<Select options={options} />);

    const select = screen.getByRole('combobox');

    await user.selectOptions(select, 'MA');

    expect(select).toHaveValue('MA');
  });

  it('should call onChange when selection changes', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <Select
        options={options}
        defaultValue="CS"
        onChange={handleChange}
      />
    );

    await user.selectOptions(
      screen.getByRole('combobox'),
      'WD'
    );

    expect(handleChange).toHaveBeenCalledTimes(1);
  });

  it('should display the default value', () => {
    render(
      <Select
        options={options}
        defaultValue="MA"
      />
    );

    expect(
      screen.getByRole('combobox')
    ).toHaveValue('MA');
  });

  it('should prevent selection when disabled', async () => {
    const user = userEvent.setup();

    render(
      <Select
        options={options}
        defaultValue="CS"
        disabled
      />
    );

    const select = screen.getByRole('combobox');

    expect(select).toBeDisabled();

    await user.selectOptions(select, 'MA');

    expect(select).toHaveValue('CS');
  });

  it('should prevent selecting disabled options', async () => {
    const user = userEvent.setup();

    render(
      <Select
        defaultValue="CS"
        options={[
          ...options,
          {
            label: 'Inactive Course',
            value: 'INACTIVE',
            disabled: true,
          },
        ]}
      />
    );

    expect(
      screen.getByRole('option', {
        name: 'Inactive Course',
      })
    ).toBeDisabled();

    const select = screen.getByRole('combobox');

    await user.selectOptions(
      select,
      'INACTIVE'
    );

    expect(select).toHaveValue('CS');
  });

  it('should support invalid state', () => {
    render(
      <Select
        options={options}
        invalid
      />
    );

    expect(
      screen.getByRole('combobox')
    ).toHaveAttribute('aria-invalid', 'true');
  });

  it('should support required fields', () => {
    render(
      <Select
        options={options}
        required
      />
    );

    expect(
      screen.getByRole('combobox')
    ).toBeRequired();
  });

  it('should support custom class names', () => {
    render(
      <Select
        options={options}
        className="custom-select"
      />
    );

    expect(
      screen.getByRole('combobox')
    ).toHaveClass('custom-select');
  });

  it('should handle empty options', () => {
    render(<Select options={[]} />);

    expect(
      screen.getByRole('combobox')
    ).toBeInTheDocument();
  });
});
