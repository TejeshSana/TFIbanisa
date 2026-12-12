import React from 'react';

/** Last line of defence: a render error shows a recovery screen, not a blank page. */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[ui] render error', error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="app-shell splash">
        <div className="cinema-bg" />
        <div className="splash-inner">
          <p className="splash-title">Something went wrong on this screen.</p>
          <p>Your seat is saved. Reloading will put you back at your table.</p>
          <button type="button" className="primary-btn" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      </div>
    );
  }
}
