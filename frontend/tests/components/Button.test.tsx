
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

import { Button } from
  '../../src/components/ui/Button';

describe('Button component', () => {
  it('should render button text', () => {
    render(
      <Button>Save Student</Button>
    );

    expect(
      screen.getByRole('button', {
        name: 'Save Student',
      })
    ).toBeInTheDocument();
  });

  it('should handle click events', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();

    render(
      <Button onClick={handleClick}>
        Save Student
      </Button>
    );

    await user.click(
      screen.getByRole('button')
    );

    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('should support disabled state', () => {
    render(
      <Button disabled>
        Save Student
      </Button>
    );

    expect(
      screen.getByRole('button')
    ).toBeDisabled();
  });

  it('should prevent clicks when disabled', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();

    render(
      <Button
        disabled
        onClick={handleClick}
      >
        Save Student
      </Button>
    );

    await user.click(
      screen.getByRole('button')
    );

    expect(handleClick).not.toHaveBeenCalled();
  });

  it('should disable the button while loading', () => {
    render(
      <Button loading>
        Saving...
      </Button>
    );

    expect(
      screen.getByRole('button')
    ).toBeDisabled();
  });

  it('should prevent clicks while loading', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();

    render(
      <Button
        loading
        onClick={handleClick}
      >
        Saving...
      </Button>
    );

    await user.click(
      screen.getByRole('button')
    );

    expect(handleClick).not.toHaveBeenCalled();
  });

  it('should support danger variant', () => {
    render(
      <Button variant="danger">
        Delete Student
      </Button>
    );

    expect(
      screen.getByRole('button', {
        name: 'Delete Student',
      })
    ).toBeInTheDocument();
  });

  it('should have button type by default', () => {
    render(
      <Button>Cancel</Button>
    );

    expect(
      screen.getByRole('button')
    ).toHaveAttribute('type', 'button');
  });

  it('should support submit type', () => {
    render(
      <Button type="submit">
        Submit
      </Button>
    );

    expect(
      screen.getByRole('button')
    ).toHaveAttribute('type', 'submit');
  });

  it('should support custom class names', () => {
    render(
      <Button className="custom-button">
        Save
      </Button>
    );

    expect(
      screen.getByRole('button')
    ).toHaveClass('custom-button');
  });
});
