import { RouterProvider } from 'react-router-dom';

import { router } from './routes/router';

import CurrentUserSync from
  './components/auth/CurrentUserSync';

export default function App() {
  return (
    <>
      <CurrentUserSync />

      <RouterProvider router={router} />
    </>
  );
}