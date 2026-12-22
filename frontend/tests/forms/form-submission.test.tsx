
import { useState } from 'react';

import {
  describe,
  it,
  expect,
  vi,
} from 'vitest';

import {
  render,
  screen,
  waitFor,
  act,
} from '@testing-library/react';

import userEvent from
  '@testing-library/user-event';

import { useForm } from 'react-hook-form';

import { zodResolver } from
  '@hookform/resolvers/zod';

import {
  loginSchema,
  type LoginFormValues,
} from '../../src/features/auth/schemas/login.schema';

interface TestFormProps {
  onSubmit: (
    values: LoginFormValues
  ) => Promise<void>;
}

function TestForm({ onSubmit }: TestFormProps) {
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: {
      errors,
      isSubmitting,
    },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const submit = async (
    values: LoginFormValues
  ) => {
    setSuccess(false);
    clearErrors('root');

    try {
      await onSubmit(values);
      setSuccess(true);
    } catch {
      setError('root', {
        message: 'Submission failed.',
      });
    }
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit(submit)}
    >
      <label htmlFor="email">
        Email
      </label>

      <input
        id="email"
        type="email"
        aria-invalid={!!errors.email}
        {...register('email')}
      />

      {errors.email && (
        <p role="alert">
          {errors.email.message}
        </p>
      )}

      <label htmlFor="password">
        Password
      </label>

      <input
        id="password"
        type="password"
        aria-invalid={!!errors.password}
        {...register('password')}
      />

      {errors.password && (
        <p role="alert">
          {errors.password.message}
        </p>
      )}

      {errors.root && (
        <p role="alert">
          {errors.root.message}
        </p>
      )}

      {success && (
        <p role="status">
          Submission successful.
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
      >
        {isSubmitting
          ? 'Submitting...'
          : 'Submit'}
      </button>
    </form>
  );
}

const validValues: LoginFormValues = {
  email: 'admin@example.com',
  password: 'Demo@123',
};

const getEmail = () =>
  screen.getByLabelText('Email');

const getPassword = () =>
  screen.getByLabelText('Password');

const getSubmitButton = () =>
  screen.getByRole('button', {
    name: 'Submit',
  });

const createSubmitHandler = () =>
  vi.fn(
    async (_values: LoginFormValues) => {
  void _values;
}
  );

async function fillValidForm(
  user: ReturnType<typeof userEvent.setup>
) {
  await user.type(
    getEmail(),
    validValues.email
  );

  await user.type(
    getPassword(),
    validValues.password
  );
}

describe('Form submission integration', () => {
  // 1. Form rendering

  it('should render the required form fields', () => {
    render(
      <TestForm
        onSubmit={createSubmitHandler()}
      />
    );

    expect(getEmail()).toBeInTheDocument();

    expect(getPassword()).toBeInTheDocument();

    expect(getSubmitButton()).toBeEnabled();
  });

  // 2. Empty form submission

  it('should reject an empty form submission', async () => {
    const user = userEvent.setup();
    const onSubmit = createSubmitHandler();

    render(<TestForm onSubmit={onSubmit} />);

    await user.click(getSubmitButton());

    expect(
      await screen.findByText(
        'Email is required.'
      )
    ).toBeInTheDocument();

    expect(
      await screen.findByText(
        'Password is required.'
      )
    ).toBeInTheDocument();

    expect(onSubmit).not.toHaveBeenCalled();
  });

  // 3. Invalid email

  it('should reject an invalid email address', async () => {
    const user = userEvent.setup();
    const onSubmit = createSubmitHandler();

    render(<TestForm onSubmit={onSubmit} />);

    await user.type(
      getEmail(),
      'invalid-email'
    );

    await user.type(
      getPassword(),
      validValues.password
    );

    await user.click(getSubmitButton());

    expect(
      await screen.findByText(
        'Enter a valid email address.'
      )
    ).toBeInTheDocument();

    expect(onSubmit).not.toHaveBeenCalled();
  });

  // 4. Missing password

  it('should reject a missing password', async () => {
    const user = userEvent.setup();
    const onSubmit = createSubmitHandler();

    render(<TestForm onSubmit={onSubmit} />);

    await user.type(
      getEmail(),
      validValues.email
    );

    await user.click(getSubmitButton());

    expect(
      await screen.findByText(
        'Password is required.'
      )
    ).toBeInTheDocument();

    expect(onSubmit).not.toHaveBeenCalled();
  });

  // 5. Valid submission

  it('should submit valid form data', async () => {
    const user = userEvent.setup();
    const onSubmit = createSubmitHandler();

    render(<TestForm onSubmit={onSubmit} />);

    await fillValidForm(user);

    await user.click(getSubmitButton());

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    expect(onSubmit).toHaveBeenCalledWith(
      validValues
    );

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument();
  });

  // 6. Corrected input

  it('should clear validation errors after correction', async () => {
    const user = userEvent.setup();
    const onSubmit = createSubmitHandler();

    render(<TestForm onSubmit={onSubmit} />);

    await user.click(getSubmitButton());

    expect(
      await screen.findByText(
        'Email is required.'
      )
    ).toBeInTheDocument();

    await fillValidForm(user);

    await waitFor(() => {
      expect(
        screen.queryByRole('alert')
      ).not.toBeInTheDocument();
    });

    await user.click(getSubmitButton());

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
  });

  // 7. Validated payload

  it('should submit the normalized email value', async () => {
    const user = userEvent.setup();
    const onSubmit = createSubmitHandler();

    render(<TestForm onSubmit={onSubmit} />);

    await user.type(
      getEmail(),
      '  admin@example.com  '
    );

    await user.type(
      getPassword(),
      validValues.password
    );

    await user.click(getSubmitButton());

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        email: 'admin@example.com',
        password: 'Demo@123',
      });
    });
  });

  // 8. Pending submission

  it('should disable submission while a request is pending', async () => {
    const user = userEvent.setup();

    let resolveSubmission!: () => void;

    const onSubmit = vi.fn(
  (_values: LoginFormValues) => {
    void _values;

    return new Promise<void>((resolve) => {
      resolveSubmission = resolve;
    });
  }
);

    render(<TestForm onSubmit={onSubmit} />);

    await fillValidForm(user);

    await user.click(getSubmitButton());

    const pendingButton =
      await screen.findByRole('button', {
        name: 'Submitting...',
      });

    try {
      expect(pendingButton).toBeDisabled();

      await user.click(pendingButton);

      expect(onSubmit).toHaveBeenCalledTimes(1);
    } finally {
      await act(async () => {
        resolveSubmission();
      });
    }

    await waitFor(() => {
      expect(getSubmitButton()).toBeEnabled();
    });
  });

  // 9. Successful submission

  it('should display a successful submission message', async () => {
    const user = userEvent.setup();
    const onSubmit = createSubmitHandler();

    render(<TestForm onSubmit={onSubmit} />);

    await fillValidForm(user);

    await user.click(getSubmitButton());

    expect(
      await screen.findByRole('status')
    ).toHaveTextContent(
      'Submission successful.'
    );

    expect(getSubmitButton()).toBeEnabled();
  });

  // 10. Failed submission

  it('should handle a failed submission', async () => {
    const user = userEvent.setup();

    const onSubmit = vi.fn(
  async (_values: LoginFormValues) => {
    void _values;

    throw new Error('Request failed');
  }
);

    render(<TestForm onSubmit={onSubmit} />);

    await fillValidForm(user);

    await user.click(getSubmitButton());

    expect(
      await screen.findByText(
        'Submission failed.'
      )
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('status')
    ).not.toBeInTheDocument();

    expect(getSubmitButton()).toBeEnabled();
  });
});
