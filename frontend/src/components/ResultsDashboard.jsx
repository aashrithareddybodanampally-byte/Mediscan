import {
  FileText, Clock, BarChart2, CheckCircle, AlertTriangle,
  XCircle, BookOpen, Layers, Search, TrendingUp, Info, ChevronDown, ChevronUp
} from 'lucide-react'
import { useState } from 'react'

export default function ResultsDashboard({ data }) {
  const {
    metadata, reading_time, overall_summary, section_summaries,
    key_insights, evidence_strength, terminology, verification,
    sections_detected, role,
  } = data

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, animation: 'fadeInUp 0.5s ease forwards' }}>
      {/* Top row: Meta + Reading */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <MetadataCard metadata={metadata} sections={sections_detected} role={role} />
        <ReadingCard reading={reading_time} />
      </div>

      {/* Evidence + Verification */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <EvidenceCard evidence={evidence_strength} />
        <VerificationCard verification={verification} />
      </div>

      {/* Overall Summary */}
      <SummaryCard title="Overall Summary" content={overall_summary} icon={<FileText size={18} />} />

      {/* Section Summaries */}
      {section_summaries && Object.keys(section_summaries).length > 0 && (
        <SectionSummariesCard summaries={section_summaries} />
      )}

      {/* Key Insights */}
      <InsightsCard insights={key_insights} />

      {/* Terminology */}
      {terminology && terminology.length > 0 && (
        <TerminologyCard terms={terminology} role={role} />
      )}
    </div>
  )
}

// ─── Cards ────────────────────────────────────────────────────────────────────

function MetadataCard({ metadata, sections, role }) {
  const roleLabels = {
    undergraduate: '🎓 Undergraduate',
    postgraduate: '📚 Postgraduate',
    researcher: '🔬 Researcher',
    healthcare: '🏥 Healthcare Pro',
  }
  return (
    <div className="card" style={{ borderRadius: 16 }}>
      <p className="section-label">Document</p>
      <h3 style={{ fontSize: 18, marginBottom: 12, fontFamily: 'var(--font-display)', lineHeight: 1.3 }}>
        {metadata.title}
      </h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <InfoRow label="File" value={metadata.filename} mono />
        <InfoRow label="Authors" value={metadata.possible_authors} />
        <InfoRow label="Characters" value={metadata.char_count?.toLocaleString()} />
        <InfoRow label="Sections Found" value={sections?.join(', ') || 'Full text'} />
        <InfoRow label="Analysis Role" value={roleLabels[role] || role} />
      </div>
    </div>
  )
}

function ReadingCard({ reading }) {
  return (
    <div className="card" style={{ borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <p className="section-label">Reading Time</p>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
        <span style={{
          fontFamily: 'var(--font-display)',
          fontSize: 72,
          lineHeight: 1,
          color: 'var(--teal-400)',
        }}>
          {reading.estimated_minutes}
        </span>
        <span style={{ color: 'var(--slate-300)', marginBottom: 8, fontSize: 16 }}>min</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <InfoRow label="Word Count" value={reading.word_count?.toLocaleString()} />
        <InfoRow label="Reading Speed" value={`${reading.reading_speed_wpm} wpm`} />
      </div>
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 11, color: 'var(--slate-400)' }}>
          <span>Quick</span><span>Moderate</span><span>Long</span>
        </div>
        <div className="progress-bar-track">
          <div
            className="progress-bar-fill"
            style={{
              width: `${Math.min(100, (reading.estimated_minutes / 30) * 100)}%`,
              background: reading.estimated_minutes < 10
                ? 'var(--teal-400)'
                : reading.estimated_minutes < 20
                  ? '#f59e0b'
                  : '#ef4444',
            }}
          />
        </div>
      </div>
    </div>
  )
}

function EvidenceCard({ evidence }) {
  const colorMap = { High: '#22c55e', Moderate: '#f59e0b', Low: '#ef4444' }
  const badgeClass = { High: 'badge-green', Moderate: 'badge-amber', Low: 'badge-red' }
  const color = colorMap[evidence.level] || '#6b7280'

  return (
    <div className="card" style={{ borderRadius: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <p className="section-label">Evidence Strength</p>
        <span className={`badge ${badgeClass[evidence.level] || 'badge-teal'}`}>
          {evidence.level}
        </span>
      </div>

      {/* Score gauge */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 12, color: 'var(--slate-400)' }}>Quality Score</span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 14, color }}>
            {evidence.score}/100
          </span>
        </div>
        <div className="progress-bar-track">
          <div
            className="progress-bar-fill"
            style={{ width: `${evidence.score}%`, background: color }}
          />
        </div>
      </div>

      {/* Reasons */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {(evidence.reasons || []).slice(0, 4).map((r, i) => (
          <div key={i} style={{
            display: 'flex', alignItems: 'flex-start', gap: 8,
            fontSize: 12, color: 'var(--slate-300)', lineHeight: 1.5,
          }}>
            <div style={{
              width: 4, height: 4, borderRadius: '50%',
              background: 'var(--teal-500)',
              marginTop: 6, flexShrink: 0,
            }} />
            {r}
          </div>
        ))}
      </div>
    </div>
  )
}

function VerificationCard({ verification }) {
  const verdictConfig = {
    'Strongly supported by results': { icon: <CheckCircle size={16} />, cls: 'badge-green' },
    'Partially supported': { icon: <AlertTriangle size={16} />, cls: 'badge-amber' },
    'Weakly supported or potentially overstated': { icon: <XCircle size={16} />, cls: 'badge-red' },
    'Unable to verify': { icon: <Info size={16} />, cls: 'badge-teal' },
  }
  const cfg = verdictConfig[verification.verdict] || verdictConfig['Unable to verify']

  return (
    <div className="card" style={{ borderRadius: 16 }}>
      <p className="section-label" style={{ marginBottom: 12 }}>Internal Verification</p>
      <div style={{ marginBottom: 12 }}>
        <span className={`badge ${cfg.cls}`}>
          {cfg.icon}
          {verification.verdict}
        </span>
      </div>

      {verification.similarity_score !== null && (
        <div style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontSize: 12, color: 'var(--slate-400)' }}>Semantic Alignment</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ivory-100)' }}>
              {(verification.similarity_score * 100).toFixed(0)}%
            </span>
          </div>
          <div className="progress-bar-track">
            <div
              className="progress-bar-fill"
              style={{
                width: `${Math.min(100, verification.similarity_score * 200)}%`,
                background: verification.similarity_score >= 0.45 ? '#22c55e' : verification.similarity_score >= 0.25 ? '#f59e0b' : '#ef4444',
              }}
            />
          </div>
        </div>
      )}

      <p style={{ fontSize: 13, color: 'var(--slate-300)', lineHeight: 1.65 }}>
        {verification.explanation}
      </p>

      {verification.flags && verification.flags.length > 0 && (
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {verification.flags.map((flag, i) => (
            <div key={i} style={{
              padding: '6px 10px', borderRadius: 8,
              background: 'rgba(245,158,11,0.08)',
              border: '1px solid rgba(245,158,11,0.18)',
              fontSize: 12, color: '#fbbf24',
              display: 'flex', alignItems: 'flex-start', gap: 8,
            }}>
              <AlertTriangle size={12} style={{ marginTop: 1, flexShrink: 0 }} />
              {flag}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function SummaryCard({ title, content, icon, sectionName }) {
  return (
    <div className="card" style={{ borderRadius: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <div style={{
          width: 34, height: 34, borderRadius: 8,
          background: 'rgba(14,165,160,0.12)', border: '1px solid rgba(14,165,160,0.2)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--teal-400)',
        }}>
          {icon}
        </div>
        <h4 style={{ fontSize: 15, fontFamily: 'var(--font-display)' }}>{title}</h4>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
          {sectionName && (
            <span className="badge badge-teal" style={{ textTransform: 'none', letterSpacing: 'normal' }}>
              {sectionName}
            </span>
          )}
          <span style={{ fontSize: 10, color: 'var(--slate-500)', border: '1px solid rgba(255,255,255,0.1)', padding: '2px 6px', borderRadius: 4 }}>
            AI Generated
          </span>
        </div>
      </div>
      <p style={{ fontSize: 14, color: 'var(--slate-300)', lineHeight: 1.75, fontWeight: 300, whiteSpace: 'pre-wrap' }}>
        {content || 'Our AI is still processing this section.'}
      </p>
    </div>
  )
}

function SectionSummariesCard({ summaries }) {
  const [expanded, setExpanded] = useState(true)
  const sectionIcons = {
    abstract: <FileText size={14} />,
    introduction: <BookOpen size={14} />,
    methods: <Layers size={14} />,
    results: <TrendingUp size={14} />,
    discussion: <Search size={14} />,
    conclusion: <CheckCircle size={14} />,
    full_text: <FileText size={14} />,
  }

  return (
    <div className="card" style={{ borderRadius: 16 }}>
      <button
        onClick={() => setExpanded(!expanded)}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          width: '100%', background: 'none', border: 'none', cursor: 'pointer',
          marginBottom: expanded ? 16 : 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 34, height: 34, borderRadius: 8,
            background: 'rgba(14,165,160,0.12)', border: '1px solid rgba(14,165,160,0.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'var(--teal-400)',
          }}>
            <Layers size={18} />
          </div>
          <h4 style={{ fontSize: 15, fontFamily: 'var(--font-display)', color: 'var(--ivory-50)' }}>
            Section Summaries
            <span style={{ fontSize: 12, color: 'var(--slate-400)', fontFamily: 'var(--font-body)', fontWeight: 400, marginLeft: 8 }}>
              ({Object.keys(summaries).length} sections)
            </span>
          </h4>
        </div>
        <span style={{ color: 'var(--slate-400)' }}>
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
      </button>

      {expanded && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {Object.entries(summaries).map(([name, text]) => (
            <div key={name} style={{
              padding: '14px 16px',
              borderRadius: 10,
              background: 'rgba(13,32,69,0.4)',
              border: '1px solid rgba(255,255,255,0.06)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <span style={{ color: 'var(--teal-400)' }}>{sectionIcons[name] || <FileText size={14} />}</span>
                <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--teal-400)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  {name.replace('_', ' ')}
                </span>
              </div>
              <p style={{ fontSize: 13, color: 'var(--slate-300)', lineHeight: 1.7, fontWeight: 300 }}>
                {text}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function InsightsCard({ insights }) {
  const rows = [
    { label: 'Research Objective', value: insights.research_objective },
    { label: 'Study Type', value: insights.study_type },
    { label: 'Sample Size', value: insights.sample_size },
    { label: 'Main Results', value: insights.main_results },
    { label: 'Conclusion', value: insights.conclusion_summary },
  ]
  return (
    <div className="card" style={{ borderRadius: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
        <div style={{
          width: 34, height: 34, borderRadius: 8,
          background: 'rgba(14,165,160,0.12)', border: '1px solid rgba(14,165,160,0.2)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--teal-400)',
        }}>
          <BarChart2 size={18} />
        </div>
        <h4 style={{ fontSize: 15, fontFamily: 'var(--font-display)' }}>Key Insights</h4>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
        {rows.map(({ label, value }, i) => (
          <div key={label}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '12px 0' }}>
              <span style={{ fontSize: 11, color: 'var(--teal-500)', fontFamily: 'var(--font-mono)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                {label}
              </span>
              <span style={{ fontSize: 13, color: 'var(--ivory-100)', lineHeight: 1.65 }}>
                {value || 'Not specified'}
              </span>
            </div>
            {i < rows.length - 1 && <div className="divider" style={{ margin: 0 }} />}
          </div>
        ))}

        {insights.limitations && insights.limitations[0] !== 'Not explicitly stated in text' && (
          <>
            <div className="divider" style={{ margin: 0 }} />
            <div style={{ padding: '12px 0' }}>
              <span style={{ fontSize: 11, color: 'var(--teal-500)', fontFamily: 'var(--font-mono)', letterSpacing: '0.08em', textTransform: 'uppercase', display: 'block', marginBottom: 8 }}>
                Limitations
              </span>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {insights.limitations.map((lim, i) => (
                  <li key={i} style={{ display: 'flex', gap: 8, fontSize: 13, color: 'var(--slate-300)', lineHeight: 1.6 }}>
                    <span style={{ color: 'var(--teal-500)', flexShrink: 0 }}>–</span>
                    {lim}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function TerminologyCard({ terms, role }) {
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? terms : terms.slice(0, 4)

  return (
    <div className="card" style={{ borderRadius: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
        <div style={{
          width: 34, height: 34, borderRadius: 8,
          background: 'rgba(14,165,160,0.12)', border: '1px solid rgba(14,165,160,0.2)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--teal-400)',
        }}>
          <BookOpen size={18} />
        </div>
        <h4 style={{ fontSize: 15, fontFamily: 'var(--font-display)' }}>
          Medical Terminology
          <span style={{ fontSize: 12, color: 'var(--slate-400)', fontFamily: 'var(--font-body)', marginLeft: 8 }}>
            {terms.length} terms found
          </span>
        </h4>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        {visible.map((t) => (
          <div key={t.term} style={{
            padding: '12px 14px',
            borderRadius: 10,
            background: 'rgba(13,32,69,0.4)',
            border: '1px solid rgba(255,255,255,0.06)',
          }}>
            <div style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--teal-400)', marginBottom: 6 }}>
              {t.term}
            </div>
            <div style={{ fontSize: 13, color: 'var(--slate-300)', lineHeight: 1.55 }}>
              {t.explanation}
            </div>
          </div>
        ))}
      </div>

      {terms.length > 4 && (
        <button
          onClick={() => setExpanded(!expanded)}
          style={{
            marginTop: 12,
            width: '100%',
            padding: '8px',
            borderRadius: 8,
            border: '1px solid rgba(255,255,255,0.08)',
            background: 'transparent',
            color: 'var(--slate-400)',
            fontSize: 12,
            cursor: 'pointer',
            transition: 'all 0.2s',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--teal-300)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--slate-400)'}
        >
          {expanded ? <><ChevronUp size={14} />Show less</> : <><ChevronDown size={14} />Show {terms.length - 4} more terms</>}
        </button>
      )}
    </div>
  )
}

function InfoRow({ label, value, mono }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
      <span style={{ fontSize: 12, color: 'var(--slate-400)', flexShrink: 0 }}>{label}</span>
      <span style={{
        fontSize: 12,
        color: 'var(--ivory-100)',
        fontFamily: mono ? 'var(--font-mono)' : 'inherit',
        textAlign: 'right',
        maxWidth: '60%',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}>
        {value || '—'}
      </span>
    </div>
  )
}