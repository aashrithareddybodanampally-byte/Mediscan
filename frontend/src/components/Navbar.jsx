import { Link, useLocation } from 'react-router-dom'
import { Activity, BookOpen, Microscope } from 'lucide-react'

export default function Navbar() {
  const { pathname } = useLocation()

  return (
    <nav style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 100,
      height: 64,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 32px',
      background: 'rgba(4, 13, 26, 0.85)',
      backdropFilter: 'blur(20px)',
      WebkitBackdropFilter: 'blur(20px)',
      borderBottom: '1px solid rgba(255,255,255,0.06)',
    }}>
      {/* Logo */}
      <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{
          width: 32, height: 32,
          background: 'linear-gradient(135deg, #0ea5a0, #14c9c3)',
          borderRadius: 8,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Activity size={18} color="#040d1a" strokeWidth={2.5} />
        </div>
        <span style={{
          fontFamily: 'var(--font-display)',
          fontSize: 20,
          letterSpacing: '-0.01em',
          color: 'var(--ivory-50)',
        }}>
          Medi<span style={{ color: 'var(--teal-400)' }}>Scan</span>
        </span>
      </Link>

      {/* Nav links */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <NavLink to="/" label="Home" icon={<BookOpen size={14} />} active={pathname === '/'} />
        <NavLink to="/analyze" label="Analyze" icon={<Microscope size={14} />} active={pathname === '/analyze'} />
      </div>
    </nav>
  )
}

function NavLink({ to, label, icon, active }) {
  return (
    <Link
      to={to}
      style={{
        display: 'flex', alignItems: 'center', gap: 6,
        padding: '6px 14px',
        borderRadius: 8,
        fontSize: 13,
        fontWeight: 500,
        color: active ? 'var(--teal-300)' : 'var(--slate-400)',
        background: active ? 'rgba(14,165,160,0.12)' : 'transparent',
        border: active ? '1px solid rgba(14,165,160,0.2)' : '1px solid transparent',
        transition: 'all 0.2s',
      }}
    >
      {icon}
      {label}
    </Link>
  )
}