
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

import { Input } from
  '../../src/components/ui/Input';

describe('Input component', () => {
  it('should render an input field', () => {
    render(<Input />);

    expect(
      screen.getByRole('textbox')
    ).toBeInTheDocument();
  });

  it('should display placeholder text', () => {
    render(
      <Input placeholder="Enter student name" />
    );

    expect(
      screen.getByPlaceholderText(
        'Enter student name'
      )
    ).toBeInTheDocument();
  });

  it('should accept user input', async () => {
    const user = userEvent.setup();

    render(<Input />);

    const input = screen.getByRole('textbox');

    await user.type(input, 'Rahul Sharma');

    expect(input).toHaveValue('Rahul Sharma');
  });

  it('should call onChange when typing', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <Input onChange={handleChange} />
    );

    await user.type(
      screen.getByRole('textbox'),
      'Rahul'
    );

    expect(handleChange).toHaveBeenCalledTimes(5);
  });

  it('should support disabled state', async () => {
    const user = userEvent.setup();

    render(<Input disabled />);

    const input = screen.getByRole('textbox');

    expect(input).toBeDisabled();

    await user.type(input, 'Rahul');

    expect(input).toHaveValue('');
  });

  it('should support read-only state', async () => {
    const user = userEvent.setup();

    render(
      <Input
        readOnly
        defaultValue="Rahul"
      />
    );

    const input = screen.getByRole('textbox');

    await user.type(input, ' Sharma');

    expect(input).toHaveValue('Rahul');
  });

  it('should support invalid state', () => {
    render(<Input invalid />);

    expect(
      screen.getByRole('textbox')
    ).toHaveAttribute('aria-invalid', 'true');
  });

  it('should support required fields', () => {
    render(<Input required />);

    expect(
      screen.getByRole('textbox')
    ).toBeRequired();
  });

  it('should display a default value', () => {
    render(
      <Input defaultValue="Rahul Sharma" />
    );

    expect(
      screen.getByRole('textbox')
    ).toHaveValue('Rahul Sharma');
  });

  it('should support email input type', () => {
    render(<Input type="email" />);

    expect(
      screen.getByRole('textbox')
    ).toHaveAttribute('type', 'email');
  });

  it('should support custom class names', () => {
    render(
      <Input className="custom-input" />
    );

    expect(
      screen.getByRole('textbox')
    ).toHaveClass('custom-input');
  });

  it('should allow clearing the input', async () => {
    const user = userEvent.setup();

    render(
      <Input defaultValue="Rahul Sharma" />
    );

    const input = screen.getByRole('textbox');

    await user.clear(input);

    expect(input).toHaveValue('');
  });
});
