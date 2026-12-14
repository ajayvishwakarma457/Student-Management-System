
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
} from '@testing-library/react';

import userEvent from
  '@testing-library/user-event';

import { SearchInput } from
  '../../src/components/common/SearchInput';

const placeholder = 'Search students...';

const getSearchInput = () =>
  screen.getByPlaceholderText(placeholder);

function SearchInputWrapper({
  initialValue = '',
}: {
  initialValue?: string;
}) {
  const [value, setValue] = useState(initialValue);

  return (
    <SearchInput
      value={value}
      onChange={setValue}
      placeholder={placeholder}
    />
  );
}

describe('SearchInput component', () => {
  it('should render the search input', () => {
    render(
      <SearchInput
        value=""
        onChange={vi.fn()}
        placeholder={placeholder}
      />
    );

    expect(
      getSearchInput()
    ).toBeInTheDocument();
  });

  it('should display a custom placeholder', () => {
    render(
      <SearchInput
        value=""
        onChange={vi.fn()}
        placeholder="Search teachers..."
      />
    );

    expect(
      screen.getByPlaceholderText(
        'Search teachers...'
      )
    ).toBeInTheDocument();
  });

  it('should display the initial search value', () => {
    render(
      <SearchInput
        value="Rahul"
        onChange={vi.fn()}
        placeholder={placeholder}
      />
    );

    expect(
      getSearchInput()
    ).toHaveValue('Rahul');
  });

  it('should allow users to type search text', async () => {
    const user = userEvent.setup();

    render(<SearchInputWrapper />);

    await user.type(
      getSearchInput(),
      'Rahul Sharma'
    );

    expect(
      getSearchInput()
    ).toHaveValue('Rahul Sharma');
  });

  it('should call onChange when typing', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <SearchInput
        value=""
        onChange={handleChange}
        placeholder={placeholder}
      />
    );

    await user.type(getSearchInput(), 'R');

    expect(
      handleChange
    ).toHaveBeenCalledTimes(1);
  });

  it('should return the correct search value', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <SearchInput
        value="Rahu"
        onChange={handleChange}
        placeholder={placeholder}
      />
    );

    await user.type(getSearchInput(), 'l');

    expect(
      handleChange
    ).toHaveBeenLastCalledWith('Rahul');
  });

  it('should allow clearing the search value', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <SearchInput
        value="Rahul"
        onChange={handleChange}
        placeholder={placeholder}
      />
    );

    await user.clear(getSearchInput());

    expect(
      handleChange
    ).toHaveBeenLastCalledWith('');
  });

  it('should update when the value prop changes', () => {
    const handleChange = vi.fn();

    const { rerender } = render(
      <SearchInput
        value="Rahul"
        onChange={handleChange}
        placeholder={placeholder}
      />
    );

    rerender(
      <SearchInput
        value="Priya"
        onChange={handleChange}
        placeholder={placeholder}
      />
    );

    expect(
      getSearchInput()
    ).toHaveValue('Priya');
  });

  it('should support controlled state', async () => {
    const user = userEvent.setup();

    render(
      <SearchInputWrapper initialValue="Rahul" />
    );

    await user.clear(getSearchInput());

    expect(
      getSearchInput()
    ).toHaveValue('');

    await user.type(
      getSearchInput(),
      'Priya'
    );

    expect(
      getSearchInput()
    ).toHaveValue('Priya');
  });

  it('should support keyboard navigation', async () => {
    const user = userEvent.setup();

    render(<SearchInputWrapper />);

    await user.tab();

    expect(
      getSearchInput()
    ).toHaveFocus();

    await user.keyboard('Rahul');

    expect(
      getSearchInput()
    ).toHaveValue('Rahul');
  });
});
