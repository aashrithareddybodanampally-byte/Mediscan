import { useNavigate } from 'react-router-dom'
import {
  Microscope, FileText, Brain, Shield, Clock, Search,
  ChevronRight, Star, BookOpen, Activity, AlertCircle, Zap
} from 'lucide-react'
import Navbar from '../components/Navbar.jsx'

const FEATURES = [
  {
    icon: <Brain size={22} />,
    title: 'AI Summarization',
    desc: 'Local transformer models generate structured section-wise and overall summaries without any cloud dependency.',
  },
  {
    icon: <Search size={22} />,
    title: 'Semantic Q&A',
    desc: 'Ask natural language questions about any paper. FAISS-powered vector search finds relevant answers in seconds.',
  },
  {
    icon: <Shield size={22} />,
    title: 'Internal Verification',
    desc: 'Automatically checks whether conclusions are semantically supported by the paper\'s own results and discussion.',
  },
  {
    icon: <Zap size={22} />,
    title: 'Evidence Scoring',
    desc: 'Qualitative strength estimation (Low / Moderate / High) based on study design, sample size, and statistical rigor.',
  },
  {
    icon: <BookOpen size={22} />,
    title: 'Term Simplification',
    desc: 'Medical terminology explained at your level — from undergraduate to healthcare professional.',
  },
  {
    icon: <Clock size={22} />,
    title: 'Reading Insights',
    desc: 'Estimated reading time, word count, and key structured insights extracted automatically.',
  },
]

const ROLES = [
  { label: 'Undergraduate', emoji: '🎓' },
  { label: 'Postgraduate', emoji: '📚' },
  { label: 'Researcher', emoji: '🔬' },
  { label: 'Healthcare Pro', emoji: '🏥' },
]

export default function Landing() {
  const navigate = useNavigate()

  return (
    <div style={{ minHeight: '100vh', overflowX: 'hidden' }}>
      <Navbar />

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '100px 24px 60px',
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Background orbs */}
        <div style={{
          position: 'absolute', top: '15%', left: '10%',
          width: 500, height: 500,
          background: 'radial-gradient(circle, rgba(14,165,160,0.12) 0%, transparent 70%)',
          borderRadius: '50%', pointerEvents: 'none',
        }} />
        <div style={{
          position: 'absolute', bottom: '10%', right: '5%',
          width: 400, height: 400,
          background: 'radial-gradient(circle, rgba(26,63,122,0.4) 0%, transparent 70%)',
          borderRadius: '50%', pointerEvents: 'none',
        }} />

        {/* Grid lines background */}
        <div style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          backgroundImage: `
            linear-gradient(rgba(255,255,255,0.015) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.015) 1px, transparent 1px)
          `,
          backgroundSize: '60px 60px',
        }} />

        <div style={{
          maxWidth: 820,
          textAlign: 'center',
          position: 'relative',
          zIndex: 1,
          animation: 'fadeInUp 0.8s ease forwards',
        }}>
          {/* Badge */}
          <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'center' }}>
            <span className="badge badge-teal">
              <Activity size={11} />
              Local AI · No Cloud · Privacy First
            </span>
          </div>

          {/* Title */}
          <h1 style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(52px, 8vw, 96px)',
            lineHeight: 1.05,
            letterSpacing: '-0.03em',
            marginBottom: 24,
          }}>
            <span className="gradient-text">Decode</span>
            <br />
            <span style={{ color: 'var(--ivory-50)' }}>Medical Research.</span>
          </h1>

          {/* Subtitle */}
          <p style={{
            fontSize: 18,
            color: 'var(--slate-300)',
            maxWidth: 560,
            margin: '0 auto 40px',
            lineHeight: 1.7,
            fontWeight: 300,
          }}>
            MediScan transforms complex medical papers into structured insights — summaries, evidence scores, terminology simplified for your level. All running locally on your machine.
          </p>

          {/* CTA buttons */}
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              className="btn btn-primary"
              onClick={() => navigate('/analyze')}
              style={{ padding: '14px 32px', fontSize: 15 }}
            >
              <Microscope size={18} />
              Analyze a Paper
              <ChevronRight size={16} />
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => document.getElementById('features').scrollIntoView({ behavior: 'smooth' })}
              style={{ padding: '14px 28px', fontSize: 15 }}
            >
              Learn More
            </button>
          </div>
        </div>

        {/* Floating preview card */}
        <div style={{
          marginTop: 72,
          maxWidth: 680,
          width: '100%',
          position: 'relative',
          zIndex: 1,
          animation: 'fadeInUp 0.9s 0.2s ease both',
        }}>
          <PreviewCard />
        </div>
      </section>

      {/* ── Features ─────────────────────────────────────────────────── */}
      <section id="features" style={{ padding: '80px 24px', maxWidth: 1100, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 60 }}>
          <p className="section-label">What MediScan Does</p>
          <h2 style={{ fontSize: 'clamp(32px, 5vw, 52px)', marginBottom: 16 }}>
            Comprehensive Paper Analysis
          </h2>
          <p style={{ color: 'var(--slate-300)', maxWidth: 500, margin: '0 auto', fontWeight: 300 }}>
            Six intelligent analysis modules — all running offline on your CPU with open-source models.
          </p>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 20,
        }}>
          {FEATURES.map((f, i) => (
            <FeatureCard key={i} {...f} delay={i * 0.08} />
          ))}
        </div>
      </section>

      {/* ── Roles ────────────────────────────────────────────────────── */}
      <section style={{ padding: '60px 24px', maxWidth: 900, margin: '0 auto', textAlign: 'center' }}>
        <p className="section-label">Built for Every Level</p>
        <h2 style={{ fontSize: 'clamp(28px, 4vw, 44px)', marginBottom: 16 }}>
          Adapted to Your Role
        </h2>
        <p style={{ color: 'var(--slate-300)', marginBottom: 40, fontWeight: 300 }}>
          Explanations adjust in depth and vocabulary based on your background.
        </p>
        <div style={{ display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
          {ROLES.map((r) => (
            <div key={r.label} style={{
              padding: '16px 28px',
              borderRadius: 12,
              background: 'var(--navy-800)',
              border: '1px solid rgba(255,255,255,0.07)',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
              minWidth: 140,
              transition: 'all 0.2s',
              cursor: 'default',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.borderColor = 'rgba(14,165,160,0.35)'
              e.currentTarget.style.background = 'rgba(14,165,160,0.08)'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.borderColor = 'rgba(255,255,255,0.07)'
              e.currentTarget.style.background = 'var(--navy-800)'
            }}>
              <span style={{ fontSize: 28 }}>{r.emoji}</span>
              <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--ivory-100)' }}>{r.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── About ────────────────────────────────────────────────────── */}
      <section style={{
        padding: '60px 24px',
        maxWidth: 760,
        margin: '0 auto',
        textAlign: 'center',
      }}>
        <div className="card glass" style={{ padding: '40px', borderRadius: 24 }}>
          <p className="section-label">About MediScan</p>
          <h2 style={{ fontSize: 36, marginBottom: 16 }}>
            Open-Source · Privacy-First · CPU-Only
          </h2>
          <p style={{ color: 'var(--slate-300)', lineHeight: 1.8, fontWeight: 300 }}>
            MediScan uses DistilBART for summarization and sentence-transformers for semantic
            search — both run entirely on your local machine. No document ever leaves your system.
            Models are downloaded once from Hugging Face Hub and cached locally thereafter.
          </p>
          <div className="divider" />
          <div style={{ display: 'flex', gap: 32, justifyContent: 'center', flexWrap: 'wrap' }}>
            {[['100%', 'Local Processing'], ['0', 'External API Calls'], ['3', 'File Formats Supported']].map(([n, l]) => (
              <div key={l} style={{ textAlign: 'center' }}>
                <div style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 44,
                  color: 'var(--teal-400)',
                  lineHeight: 1,
                }}>{n}</div>
                <div style={{ fontSize: 12, color: 'var(--slate-400)', marginTop: 4 }}>{l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Disclaimer ───────────────────────────────────────────────── */}
      <section style={{ padding: '40px 24px', maxWidth: 700, margin: '0 auto 40px' }}>
        <div style={{
          padding: '20px 24px',
          borderRadius: 12,
          background: 'rgba(245, 158, 11, 0.06)',
          border: '1px solid rgba(245, 158, 11, 0.18)',
          display: 'flex', gap: 14, alignItems: 'flex-start',
        }}>
          <AlertCircle size={20} color="#fbbf24" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <p style={{ fontSize: 13, fontWeight: 600, color: '#fbbf24', marginBottom: 4 }}>
              Research & Educational Use Only
            </p>
            <p style={{ fontSize: 13, color: 'var(--slate-300)', lineHeight: 1.65 }}>
              MediScan is for research and educational purposes only. It does not constitute
              medical advice, diagnosis, or treatment. Always consult qualified healthcare
              professionals for medical decisions.
            </p>
          </div>
        </div>
      </section>

      {/* ── Footer ───────────────────────────────────────────────────── */}
      <footer style={{
        borderTop: '1px solid rgba(255,255,255,0.06)',
        padding: '24px',
        textAlign: 'center',
        color: 'var(--slate-400)',
        fontSize: 13,
      }}>
        <p>MediScan · AI-Powered Medical Research Analyzer · Built with FastAPI + React + Hugging Face</p>
      </footer>
    </div>
  )
}

function FeatureCard({ icon, title, desc, delay }) {
  return (
    <div
      className="card"
      style={{
        animation: `fadeInUp 0.6s ${delay}s ease both`,
        opacity: 0,
      }}
    >
      <div style={{
        width: 44, height: 44,
        borderRadius: 10,
        background: 'rgba(14,165,160,0.12)',
        border: '1px solid rgba(14,165,160,0.2)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: 'var(--teal-400)',
        marginBottom: 16,
      }}>
        {icon}
      </div>
      <h3 style={{ fontSize: 18, marginBottom: 8, fontFamily: 'var(--font-display)' }}>{title}</h3>
      <p style={{ fontSize: 14, color: 'var(--slate-300)', lineHeight: 1.7, fontWeight: 300 }}>{desc}</p>
    </div>
  )
}

function PreviewCard() {
  return (
    <div className="card glass" style={{
      borderRadius: 20,
      padding: 0,
      overflow: 'hidden',
      boxShadow: '0 24px 80px rgba(0,0,0,0.5)',
    }}>
      {/* header bar */}
      <div style={{
        padding: '12px 20px',
        background: 'rgba(13,32,69,0.8)',
        borderBottom: '1px solid rgba(255,255,255,0.07)',
        display: 'flex', alignItems: 'center', gap: 8,
      }}>
        {['#ef4444','#f59e0b','#22c55e'].map(c => (
          <div key={c} style={{ width: 10, height: 10, borderRadius: '50%', background: c, opacity: 0.7 }} />
        ))}
        <span style={{ marginLeft: 8, fontSize: 12, color: 'var(--slate-400)' }}>
          analysis_result.json — MediScan
        </span>
      </div>
      {/* mock content */}
      <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Row label="Evidence Strength" value={<span className="badge badge-green">High · 82/100</span>} />
        <Row label="Study Type" value="Randomized Controlled Trial" />
        <Row label="Sample Size" value="n = 2,847 participants" />
        <Row label="Verification" value={<span className="badge badge-teal">Strongly supported by results</span>} />
        <Row label="Reading Time" value="~18 minutes · 4,520 words" />
        <div style={{ height: 6, background: 'var(--navy-700)', borderRadius: 3, overflow: 'hidden', marginTop: 4 }}>
          <div style={{
            height: '100%', width: '82%',
            background: 'linear-gradient(90deg, var(--teal-500), var(--teal-300))',
            borderRadius: 3,
          }} />
        </div>
      </div>
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
      <span style={{ fontSize: 12, color: 'var(--slate-400)' }}>{label}</span>
      <span style={{ fontSize: 13, color: 'var(--ivory-100)', fontWeight: 500 }}>{value}</span>
    </div>
  )
}