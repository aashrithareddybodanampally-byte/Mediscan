import { useState, useEffect } from 'react'
import axios from 'axios'
import Navbar from '../components/Navbar.jsx'
import FileUpload from '../components/FileUpload.jsx'
import RoleSelector from '../components/RoleSelector.jsx'
import ResultsDashboard from '../components/ResultsDashboard.jsx'
import QAPanel from '../components/QAPanel.jsx'
import { AlertCircle, Microscope, Cpu, Zap } from 'lucide-react'

const PROCESSING_STEPS = [
  'Extracting document text…',
  'Detecting sections…',
  'Running AI summarization (this may take 1–3 min on first run)…',
  'Extracting key insights…',
  'Estimating evidence strength…',
  'Verifying internal consistency…',
  'Building semantic search index…',
  'Finalizing analysis…',
]

export default function Analysis() {
  const [file, setFile] = useState(null)
  const [role, setRole] = useState('researcher')
  const [loading, setLoading] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const [results, setResults] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    // Check if there's already an analyzed document in the backend session
    const restoreSession = async () => {
      try {
        const res = await axios.get('/api/models/status')
        if (res.data.last_results) {
          setResults(res.data.last_results)
        }
      } catch (e) {
        console.warn('Could not restore session:', e)
      }
    }
    restoreSession()
  }, [])

  const handleAnalyze = async () => {
    if (!file) return

    setLoading(true)
    setError(null)
    setResults(null)
    setStepIndex(0)

    // Simulate step progress
    const stepTimer = setInterval(() => {
      setStepIndex(prev => Math.min(prev + 1, PROCESSING_STEPS.length - 1))
    }, 3000)

    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('role', role)

      const res = await axios.post('/api/analyze', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 300000, // 5 minute timeout
      })

      setResults(res.data)
    } catch (e) {
      const msg = e.response?.data?.detail || e.message || 'Analysis failed. Please try again.'
      setError(msg)
    } finally {
      clearInterval(stepTimer)
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', paddingTop: 64 }}>
      <Navbar />

      {/* ── Page header ─────────────────────────────────────── */}
      <div style={{
        padding: '48px 32px 32px',
        maxWidth: 1280,
        margin: '0 auto',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <p className="section-label">Analysis Console</p>
            <h1 style={{ fontSize: 'clamp(28px, 4vw, 42px)', marginBottom: 8 }}>
              Upload & Analyze
            </h1>
            <p style={{ color: 'var(--slate-300)', fontWeight: 300, maxWidth: 480 }}>
              Upload a medical research paper and receive AI-powered structured insights in minutes.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 16 }}>
            {[
              { icon: <Cpu size={14} />, label: 'CPU-Only' },
              { icon: <Zap size={14} />, label: 'Local AI' },
            ].map(({ icon, label }) => (
              <div key={label} style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '8px 14px',
                borderRadius: 8,
                background: 'rgba(14,165,160,0.08)',
                border: '1px solid rgba(14,165,160,0.15)',
                fontSize: 12, color: 'var(--teal-300)',
              }}>
                {icon} {label}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Main layout ──────────────────────────────────────── */}
      <div style={{
        maxWidth: 1280,
        margin: '0 auto',
        padding: '32px',
        display: 'grid',
        gridTemplateColumns: results ? '360px 1fr' : '1fr',
        gap: 24,
        alignItems: 'start',
      }}>
        {/* ── Left panel: Upload + config ─ */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Upload */}
          <div className="card" style={{ borderRadius: 20 }}>
            <p className="section-label" style={{ marginBottom: 14 }}>Document</p>
            <FileUpload onFileSelect={setFile} selectedFile={file} disabled={loading} />
          </div>

          {/* Role */}
          <div className="card" style={{ borderRadius: 20 }}>
            <p className="section-label" style={{ marginBottom: 14 }}>Your Role</p>
            <RoleSelector selected={role} onChange={setRole} disabled={loading} />
          </div>

          {/* Analyze button */}
          <button
            className="btn btn-primary"
            onClick={handleAnalyze}
            disabled={!file || loading}
            style={{
              width: '100%',
              padding: '14px',
              fontSize: 15,
              borderRadius: 14,
              justifyContent: 'center',
            }}
          >
            {loading
              ? <><span className="spinner" /> Analyzing…</>
              : <><Microscope size={18} /> Analyze Paper</>
            }
          </button>

          {/* Disclaimer */}
          <div style={{
            padding: '14px 16px',
            borderRadius: 12,
            background: 'rgba(245,158,11,0.06)',
            border: '1px solid rgba(245,158,11,0.15)',
            display: 'flex', gap: 10, alignItems: 'flex-start',
          }}>
            <AlertCircle size={14} color="#fbbf24" style={{ marginTop: 1, flexShrink: 0 }} />
            <p style={{ fontSize: 12, color: 'var(--slate-400)', lineHeight: 1.6 }}>
              For research and educational purposes only. Not medical advice.
            </p>
          </div>

          {/* Q&A after analysis */}
          {results && <QAPanel qaChunks={results.qa_chunks_indexed || 0} />}
        </div>

        {/* ── Right panel: Results ─ */}
        <div>
          {loading && <LoadingState steps={PROCESSING_STEPS} currentStep={stepIndex} />}
          {error && <ErrorState message={error} onRetry={() => { setError(null) }} />}
          {results && !loading && <ResultsDashboard data={results} />}
          {!results && !loading && !error && (
            <EmptyState />
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Loading State ────────────────────────────────────────────────────────────

function LoadingState({ steps, currentStep }) {
  return (
    <div className="card" style={{
      borderRadius: 20,
      textAlign: 'center',
      padding: 48,
    }}>
      {/* Animated icon */}
      <div style={{
        width: 72, height: 72,
        borderRadius: '50%',
        background: 'linear-gradient(135deg, rgba(14,165,160,0.2), rgba(14,165,160,0.05))',
        border: '2px solid rgba(14,165,160,0.3)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        margin: '0 auto 24px',
        animation: 'float 2s ease-in-out infinite',
      }}>
        <Microscope size={32} color="var(--teal-400)" />
      </div>

      <h3 style={{ fontSize: 20, marginBottom: 8, fontFamily: 'var(--font-display)' }}>
        Analyzing Your Paper
      </h3>
      <p style={{ color: 'var(--slate-400)', fontSize: 14, marginBottom: 32, fontWeight: 300 }}>
        AI models are processing your document locally. First run downloads models (~1GB) and takes longer.
      </p>

      {/* Steps */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 400, margin: '0 auto' }}>
        {steps.map((step, i) => {
          const done = i < currentStep
          const active = i === currentStep
          return (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '10px 16px',
              borderRadius: 10,
              background: active ? 'rgba(14,165,160,0.1)' : 'transparent',
              border: active ? '1px solid rgba(14,165,160,0.2)' : '1px solid transparent',
              transition: 'all 0.3s',
              opacity: done ? 0.5 : active ? 1 : 0.35,
            }}>
              <div style={{ flexShrink: 0 }}>
                {done
                  ? <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'var(--teal-500)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                      <path d="M2 5L4 7L8 3" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </div>
                  : active
                    ? <span className="spinner" style={{ width: 18, height: 18 }} />
                    : <div style={{ width: 18, height: 18, borderRadius: '50%', border: '1.5px solid rgba(255,255,255,0.15)' }} />
                }
              </div>
              <span style={{ fontSize: 13, color: active ? 'var(--ivory-50)' : 'var(--slate-400)' }}>
                {step}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Error State ──────────────────────────────────────────────────────────────

function ErrorState({ message, onRetry }) {
  return (
    <div className="card" style={{ borderRadius: 20, textAlign: 'center', padding: 40 }}>
      <div style={{
        width: 60, height: 60, borderRadius: '50%',
        background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        margin: '0 auto 20px',
      }}>
        <AlertCircle size={28} color="#f87171" />
      </div>
      <h3 style={{ fontSize: 18, marginBottom: 8, fontFamily: 'var(--font-display)' }}>Analysis Failed</h3>
      <p style={{ fontSize: 14, color: 'var(--slate-400)', marginBottom: 24, maxWidth: 400, margin: '0 auto 24px' }}>
        {message}
      </p>
      <button className="btn btn-secondary" onClick={onRetry}>Try Again</button>
    </div>
  )
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <div style={{
      textAlign: 'center', padding: '80px 24px',
      color: 'var(--slate-400)',
    }}>
      <div style={{
        width: 80, height: 80, borderRadius: '50%',
        background: 'rgba(14,165,160,0.06)',
        border: '1px dashed rgba(14,165,160,0.2)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        margin: '0 auto 24px',
      }}>
        <Microscope size={32} color="rgba(14,165,160,0.4)" />
      </div>
      <h3 style={{ fontSize: 20, marginBottom: 8, fontFamily: 'var(--font-display)', color: 'var(--ivory-100)' }}>
        Ready to Analyze
      </h3>
      <p style={{ fontSize: 14, maxWidth: 380, margin: '0 auto', lineHeight: 1.7, fontWeight: 300 }}>
        Upload a medical research paper on the left and click <strong style={{ color: 'var(--teal-400)' }}>Analyze Paper</strong> to generate structured insights.
      </p>
    </div>
  )
}