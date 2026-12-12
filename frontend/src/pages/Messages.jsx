import { Component } from 'react';
import { Link } from 'react-router-dom';
import { homeFor, useAuth } from '../auth';
import { useTitle } from '../hooks';
import { Button } from '../components/ui';

export function AccessDenied() {
  useTitle('Access denied');
  const { user } = useAuth();
  return (
    <div className="message-page">
      <h1>You cannot open this page</h1>
      <p>It is not available for a {user.role} account. If you need it, log in with a different account.</p>
      <Link className="button" data-variant="primary" to={homeFor(user)}>Go to my portal</Link>
    </div>
  );
}

export function NotFound() {
  useTitle('Page not found');
  return (
    <main className="message-page">
      <h1>This page does not exist</h1>
      <p>The address may have a typing mistake, or the page was moved.</p>
      <Link className="button" data-variant="primary" to="/">Go to the start page</Link>
    </main>
  );
}

export function Offline({ onRetry }) {
  return (
    <main className="message-page">
      <h1>The server cannot be reached</h1>
      <p>You are still logged in. Check your connection, then try again.</p>
      <Button onClick={onRetry}>Try again</Button>
    </main>
  );
}

// If a page crashes, the user sees this instead of a blank screen.
export class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="message-page">
        <h1>This page stopped working</h1>
        <p>Nothing you saved is lost. Reload the page to continue.</p>
        <Button onClick={() => window.location.reload()}>Reload page</Button>
      </main>
    );
  }
}
