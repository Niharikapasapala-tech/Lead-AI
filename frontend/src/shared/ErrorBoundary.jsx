import { Component } from 'react'

// Keeps one broken component from taking down the whole page.
class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error(`[${this.props.name ?? 'component'}] failed to render`, error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="boundary-fallback" role="alert">
          <strong>{this.props.name ?? 'This section'} could not render.</strong>
          <span>Check the browser console for details.</span>
        </div>
      )
    }
    return this.props.children
  }
}

export default ErrorBoundary
