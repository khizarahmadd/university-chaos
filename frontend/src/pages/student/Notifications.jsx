import { useEffect, useRef } from 'react';
import { patch } from '../../api';
import { useApi, useTitle } from '../../hooks';
import { dateTime, readable } from '../../format';
import { Empty, Load, PageHeader } from '../../components/ui';

export default function Notifications() {
  useTitle('Notifications');
  const state = useApi('/notifications/my');
  const marked = useRef(false);
  useEffect(() => {
    if (!state.data?.unread || marked.current) return;
    marked.current = true;
    // New ones stay highlighted on this visit; only the number in the menu disappears.
    patch('/notifications/read').then(() => window.dispatchEvent(new Event('notifications-read'))).catch(() => {});
  }, [state.data]);
  return (
    <>
      <PageHeader art="bell" title="Notifications">Waitlist seats and changes to your date sheet.</PageHeader>
      <Load state={state}>
        {({ notifications }) => (notifications.length ? (
          <ul className="notes">
            {notifications.map((n) => (
              <li key={n._id} data-new={!n.isRead || undefined}><p>{readable(n.message)}</p><time dateTime={n.createdAt}>{dateTime(n.createdAt)}</time></li>
            ))}
          </ul>
        ) : <Empty title="Nothing new">You will see a message here when you get a seat from the waitlist or an exam changes.</Empty>)}
      </Load>
    </>
  );
}
