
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

import { Pagination } from
  '../../src/components/tables/Pagination';

const createProps = () => ({
  page: 1,
  limit: 10,
  total: 100,
  onPageChange: vi.fn(),
  onLimitChange: vi.fn(),
});

const getPreviousButton = () =>
  screen.getByRole('button', {
    name: /previous/i,
  });

const getNextButton = () =>
  screen.getByRole('button', {
    name: /next/i,
  });

describe('Pagination component', () => {
  it('should render pagination controls', () => {
    render(<Pagination {...createProps()} />);

    expect(
      getPreviousButton()
    ).toBeInTheDocument();

    expect(
      getNextButton()
    ).toBeInTheDocument();
  });

  it('should navigate to the next page', async () => {
    const user = userEvent.setup();
    const props = createProps();

    render(<Pagination {...props} />);

    await user.click(getNextButton());

    expect(
      props.onPageChange
    ).toHaveBeenCalledTimes(1);

    expect(
      props.onPageChange
    ).toHaveBeenCalledWith(2);
  });

  it('should navigate to the previous page', async () => {
    const user = userEvent.setup();
    const props = createProps();

    render(
      <Pagination
        {...props}
        page={3}
      />
    );

    await user.click(getPreviousButton());

    expect(
      props.onPageChange
    ).toHaveBeenCalledTimes(1);

    expect(
      props.onPageChange
    ).toHaveBeenCalledWith(2);
  });

  it('should disable previous navigation on first page', async () => {
    const user = userEvent.setup();
    const props = createProps();

    render(
      <Pagination
        {...props}
        page={1}
      />
    );

    expect(
      getPreviousButton()
    ).toBeDisabled();

    await user.click(getPreviousButton());

    expect(
      props.onPageChange
    ).not.toHaveBeenCalled();
  });

  it('should disable next navigation on last page', async () => {
    const user = userEvent.setup();
    const props = createProps();

    render(
      <Pagination
        {...props}
        page={10}
      />
    );

    expect(
      getNextButton()
    ).toBeDisabled();

    await user.click(getNextButton());

    expect(
      props.onPageChange
    ).not.toHaveBeenCalled();
  });

  it('should display the current page size', () => {
    render(
      <Pagination
        {...createProps()}
        limit={25}
      />
    );

    expect(
      screen.getByRole('combobox')
    ).toHaveValue('25');
  });

  it('should handle page size changes', async () => {
    const user = userEvent.setup();
    const props = createProps();

    render(<Pagination {...props} />);

    await user.selectOptions(
      screen.getByRole('combobox'),
      '50'
    );

    expect(
      props.onLimitChange
    ).toHaveBeenCalledTimes(1);

    expect(
      props.onLimitChange
    ).toHaveBeenCalledWith(50);
  });

  it('should render supported page size options', () => {
    render(<Pagination {...createProps()} />);

    const select = screen.getByRole('combobox');

    const options = within(select)
      .getAllByRole('option')
      .map((option) =>
        option.getAttribute('value')
      );

    expect(options).toEqual([
      '10',
      '25',
      '50',
      '100',
    ]);
  });

  it('should disable navigation for a single page', () => {
    render(
      <Pagination
        {...createProps()}
        total={5}
      />
    );

    expect(
      getPreviousButton()
    ).toBeDisabled();

    expect(
      getNextButton()
    ).toBeDisabled();
  });

  it('should handle zero records', () => {
    render(
      <Pagination
        {...createProps()}
        total={0}
      />
    );

    expect(
      getPreviousButton()
    ).toBeDisabled();

    expect(
      getNextButton()
    ).toBeDisabled();
  });

  it('should update when the current page changes', () => {
    const props = createProps();

    const { rerender } = render(
      <Pagination
        {...props}
        page={1}
      />
    );

    expect(
      getPreviousButton()
    ).toBeDisabled();

    rerender(
      <Pagination
        {...props}
        page={2}
      />
    );

    expect(
      getPreviousButton()
    ).toBeEnabled();

    expect(
      getNextButton()
    ).toBeEnabled();
  });

  it('should handle a partially filled last page', () => {
    render(
      <Pagination
        {...createProps()}
        page={3}
        limit={10}
        total={25}
      />
    );

    expect(
      getPreviousButton()
    ).toBeEnabled();

    expect(
      getNextButton()
    ).toBeDisabled();
  });
});
