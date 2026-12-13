import { Moon, Sun, Monitor } from 'lucide-react';

import { useThemeStore } from '../../stores';

import {
  Button,
  DropdownMenu,
} from '../../components/ui';

export default function ThemeSwitcher() {
  const theme = useThemeStore(
    (state) => state.theme
  );

  const setTheme = useThemeStore(
    (state) => state.setTheme
  );

  return (
    <DropdownMenu
      trigger={
        <Button
          variant="ghost"
          className="size-10 p-0"
          aria-label="Change application theme"
        >
          {theme === 'light' && <Sun size={20} />}

          {theme === 'dark' && <Moon size={20} />}

          {theme === 'system' && <Monitor size={20} />}
        </Button>
      }
      items={[
        {
          id: 'light',
          label: 'Light',
          icon: <Sun size={16} />,
          onSelect: () => setTheme('light'),
        },
        {
          id: 'dark',
          label: 'Dark',
          icon: <Moon size={16} />,
          onSelect: () => setTheme('dark'),
        },
        {
          id: 'system',
          label: 'System',
          icon: <Monitor size={16} />,
          onSelect: () => setTheme('system'),
        },
      ]}
    />
  );
}