import { useState, useRef } from 'react'
import { Upload, FileText, X, CheckCircle } from 'lucide-react'

export default function FileUpload({ onFileSelect, selectedFile, disabled }) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef(null)

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) validateAndSelect(file)
  }

  const handleChange = (e) => {
    const file = e.target.files[0]
    if (file) validateAndSelect(file)
  }

  const validateAndSelect = (file) => {
    const ext = file.name.split('.').pop().toLowerCase()
    if (!['pdf', 'docx', 'txt'].includes(ext)) {
      alert('Please upload a PDF, DOCX, or TXT file.')
      return
    }
    onFileSelect(file)
  }

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const extColor = {
    pdf: '#ef4444',
    docx: '#3b82f6',
    txt: '#6b7280',
  }

  if (selectedFile) {
    const ext = selectedFile.name.split('.').pop().toLowerCase()
    return (
      <div style={{
        padding: '20px 24px',
        borderRadius: 14,
        background: 'rgba(14,165,160,0.08)',
        border: '1px solid rgba(14,165,160,0.25)',
        display: 'flex', alignItems: 'center', gap: 16,
      }}>
        <div style={{
          width: 44, height: 44, borderRadius: 10,
          background: extColor[ext] ? `${extColor[ext]}22` : 'rgba(255,255,255,0.07)',
          border: `1px solid ${extColor[ext] || '#6b7280'}33`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}>
          <FileText size={20} color={extColor[ext] || '#6b7280'} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontSize: 14, fontWeight: 500, color: 'var(--ivory-50)',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {selectedFile.name}
          </div>
          <div style={{ fontSize: 12, color: 'var(--slate-400)', marginTop: 2 }}>
            {formatSize(selectedFile.size)} · {ext.toUpperCase()}
          </div>
        </div>
        <CheckCircle size={20} color="var(--teal-400)" />
        {!disabled && (
          <button
            onClick={() => onFileSelect(null)}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--slate-400)', padding: 4, borderRadius: 4,
              transition: 'color 0.2s',
            }}
            onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
            onMouseLeave={e => e.currentTarget.style.color = 'var(--slate-400)'}
          >
            <X size={16} />
          </button>
        )}
      </div>
    )
  }

  return (
    <div
      onClick={() => !disabled && inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      style={{
        padding: '40px 24px',
        borderRadius: 14,
        border: `2px dashed ${dragging ? 'var(--teal-400)' : 'rgba(255,255,255,0.12)'}`,
        background: dragging ? 'rgba(14,165,160,0.06)' : 'rgba(13,32,69,0.3)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
        cursor: disabled ? 'not-allowed' : 'pointer',
        transition: 'all 0.2s',
        textAlign: 'center',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <div style={{
        width: 52, height: 52, borderRadius: 12,
        background: dragging ? 'rgba(14,165,160,0.15)' : 'rgba(255,255,255,0.05)',
        border: '1px solid rgba(255,255,255,0.1)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'all 0.2s',
        animation: dragging ? 'pulse-teal 1s infinite' : 'none',
      }}>
        <Upload size={22} color={dragging ? 'var(--teal-400)' : 'var(--slate-400)'} />
      </div>
      <div>
        <p style={{ fontSize: 15, fontWeight: 500, color: 'var(--ivory-100)', marginBottom: 4 }}>
          {dragging ? 'Drop your file here' : 'Upload research paper'}
        </p>
        <p style={{ fontSize: 13, color: 'var(--slate-400)' }}>
          Drag & drop or click to browse · PDF, DOCX, TXT
        </p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,.txt"
        onChange={handleChange}
        style={{ display: 'none' }}
        disabled={disabled}
      />
    </div>
  )
}