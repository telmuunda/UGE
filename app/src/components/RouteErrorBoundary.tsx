import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = { children: ReactNode };
type State = { hasError: boolean };

export default class RouteErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Route rendering failed', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="panel" role="alert" lang="mn" translate="no">
          <h1>Уучлаарай, энэ хэсэгт алдаа гарлаа.</h1>
          <p>Хуудсыг дахин ачаалаад үзнэ үү.</p>
          <button className="btn" onClick={() => window.location.reload()}>Дахин ачаалах</button>
        </section>
      );
    }

    return this.props.children;
  }
}
