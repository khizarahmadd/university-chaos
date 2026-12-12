import { useEffect, useState } from 'react';
import { Skeleton } from '../components/ui';

// The student pages and the admin pages are two separate downloads, so nobody
// waits for pages they cannot open. The log in page fetches them in advance.
const files = { student: () => import('./student'), admin: () => import('./admin') };
const ready = {};

export async function loadPages(kind) {
  ready[kind] ??= await files[kind]();
  return ready[kind];
}

// Shows one page of a portal, without any delay if its file is already here.
export default function PortalPage({ kind, name }) {
  const [pages, setPages] = useState(ready[kind]);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!pages) loadPages(kind).then(setPages, setError);
  }, [kind, pages]);

  if (error) throw error; // ErrorBoundary offers to reload the page
  const Page = pages?.[name];
  return Page ? <Page /> : <Skeleton lines={8} />;
}
