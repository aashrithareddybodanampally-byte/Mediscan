const ROLES = [
  {
    id: 'undergraduate',
    label: 'Undergraduate',
    emoji: '🎓',
    desc: 'Simple language, core concepts explained',
  },
  {
    id: 'postgraduate',
    label: 'Postgraduate',
    emoji: '📚',
    desc: 'Intermediate depth, methods included',
  },
  {
    id: 'researcher',
    label: 'Researcher',
    emoji: '🔬',
    desc: 'Technical, full statistical context',
  },
  {
    id: 'healthcare',
    label: 'Healthcare Pro',
    emoji: '🏥',
    desc: 'Clinical framing and terminology',
  },
]

export default function RoleSelector({ selected, onChange, disabled }) {
  const isSelected = (id) => selected === id
  const btnBase = (id) => ({
    padding: '14px 16px',
    borderRadius: 12,
    border: isSelected(id)
      ? '1.5px solid rgba(14,165,160,0.5)'
      : '1px solid rgba(255,255,255,0.08)',
    background: isSelected(id)
      ? 'rgba(14,165,160,0.1)'
      : 'rgba(13,32,69,0.4)',
    cursor: disabled ? 'not-allowed' : 'pointer',
    textAlign: 'left',
    transition: 'all 0.2s',
    opacity: disabled ? 0.6 : 1,
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>

      {/* ── Non-Medical Student — full-width featured card ── */}
      <button
        onClick={() => !disabled && onChange('general')}
        disabled={disabled}
        style={{
          padding: '13px 16px',
          borderRadius: 12,
          border: isSelected('general')
            ? '1.5px solid rgba(14,165,160,0.6)'
            : '1px solid rgba(14,165,160,0.22)',
          background: isSelected('general')
            ? 'rgba(14,165,160,0.12)'
            : 'rgba(14,165,160,0.04)',
          cursor: disabled ? 'not-allowed' : 'pointer',
          textAlign: 'left',
          transition: 'all 0.2s',
          opacity: disabled ? 0.6 : 1,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          width: '100%',
        }}
        onMouseEnter={e => {
          if (!disabled && !isSelected('general')) {
            e.currentTarget.style.background = 'rgba(14,165,160,0.08)'
            e.currentTarget.style.borderColor = 'rgba(14,165,160,0.4)'
          }
        }}
        onMouseLeave={e => {
          if (!disabled && !isSelected('general')) {
            e.currentTarget.style.background = 'rgba(14,165,160,0.04)'
            e.currentTarget.style.borderColor = 'rgba(14,165,160,0.22)'
          }
        }}
      >
        <span style={{ fontSize: 22 }}>🧑‍💻</span>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
            <span style={{
              fontSize: 13, fontWeight: 600,
              color: isSelected('general') ? 'var(--teal-300)' : 'var(--ivory-100)',
            }}>
              Non-Medical Student
            </span>
            <span style={{
              padding: '1px 7px', borderRadius: 20, fontSize: 10,
              background: 'rgba(14,165,160,0.15)',
              border: '1px solid rgba(14,165,160,0.3)',
              color: 'var(--teal-300)',
              fontWeight: 500,
            }}>
              New
            </span>
          </div>
          <p style={{ fontSize: 11, color: 'var(--slate-400)', lineHeight: 1.4 }}>
            Plain English only — zero jargon, everyday analogies, perfect for curious non-medical readers
          </p>
        </div>
        {isSelected('general') && (
          <span style={{ color: 'var(--teal-400)', fontSize: 18, fontWeight: 700 }}>✓</span>
        )}
      </button>

      {/* ── Standard roles in 2-column grid ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        {ROLES.map((role) => (
          <button
            key={role.id}
            onClick={() => !disabled && onChange(role.id)}
            disabled={disabled}
            style={btnBase(role.id)}
            onMouseEnter={e => {
              if (!disabled && !isSelected(role.id)) {
                e.currentTarget.style.background = 'rgba(14,165,160,0.05)'
                e.currentTarget.style.borderColor = 'rgba(14,165,160,0.25)'
              }
            }}
            onMouseLeave={e => {
              if (!disabled && !isSelected(role.id)) {
                e.currentTarget.style.background = 'rgba(13,32,69,0.4)'
                e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'
              }
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span style={{ fontSize: 16 }}>{role.emoji}</span>
              <span style={{
                fontSize: 13,
                fontWeight: 600,
                color: isSelected(role.id) ? 'var(--teal-300)' : 'var(--ivory-100)',
              }}>
                {role.label}
              </span>
            </div>
            <p style={{ fontSize: 11, color: 'var(--slate-400)', lineHeight: 1.4 }}>
              {role.desc}
            </p>
          </button>
        ))}
      </div>
    </div>
  )
}