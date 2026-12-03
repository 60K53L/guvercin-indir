import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('Uygulama Hatası (ErrorBoundary):', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          padding: '40px 20px',
          textAlign: 'center',
          background: '#0f172a',
          color: '#f8fafc',
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
          <h2 style={{ color: '#ef4444', marginBottom: 12 }}>Beklenmeyen Bir Durum Oluştu</h2>
          <p style={{ maxWidth: 500, color: '#94a3b8', fontSize: 14, marginBottom: 24, lineHeight: 1.5 }}>
            {this.state.error?.message || 'Bir sistem hatası meydana geldi.'}
          </p>
          <div style={{ display: 'flex', gap: 12 }}>
            <button
              type="button"
              className="btn primary"
              style={{ padding: '10px 24px', fontSize: 14, fontWeight: 700 }}
              onClick={() => {
                this.setState({ hasError: false, error: null })
                window.location.reload()
              }}
            >
              🔄 Uygulamayı Yenile
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
