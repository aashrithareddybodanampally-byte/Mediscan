import { useState, useRef, useEffect } from 'react'
import { Send, HelpCircle, ChevronDown, ChevronUp, Cpu, Zap, BookOpen } from 'lucide-react'
import axios from 'axios'

const SUGGESTED_QUESTIONS = [
  'What is the main finding of this study?',
  'What methodology was used?',
  'What are the study limitations?',
  'What was the sample size and population?',
  'What were the key results?',
  'What conclusions did the authors draw?',
]

const METHOD_LABELS = {
  extractive_rag:     { label: 'Verified Extract', color: '#22c55e', icon: <Zap size={10} /> },
  section_routed:     { label: 'Topic Expert',    color: '#14c9c3', icon: <BookOpen size={10} /> },
  heuristic_fallback: { label: 'Quick Scan',      color: '#f59e0b', icon: <Cpu size={10} /> },
  none:               { label: 'Wait for Upload', color: '#6b7280', icon: null },
  error:              { label: 'Technical Error', color: '#ef4444', icon: null },
}

export default function QAPanel({ qaChunks = 0 }) {
  const isReady = qaChunks > 0
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(true)
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const sendQuestion = async (question) => {
    const q = (question || input).trim()
    if (!q || loading) return

    setInput('')
    setShowSuggestions(false)
    setMessages(prev => [...prev, { role: 'user', text: q }])
    setLoading(true)

    try {
      const res = await axios.post('/api/qa', { question: q }, { timeout: 60000 })
      const { answer, source_chunks, confidence, method } = res.data
      setMessages(prev => [...prev, {
        role: 'bot',
        text: answer,
        meta: { source_chunks, confidence, method },
      }])
    } catch (e) {
      const msg = e.response?.data?.detail || e.message || 'Request failed.'
      setMessages(prev => [...prev, {
        role: 'bot',
        text: `Sorry, an error occurred: ${msg}`,
        meta: { method: 'error' },
      }])
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendQuestion() }
  }

  return (
    <div className="card" style={{
      borderRadius: 20, padding: 0, overflow: 'hidden',
      display: 'flex', flexDirection: 'column', maxHeight: 580,
    }}>
      {/* Header */}
      <div style={{
        padding: '14px 18px',
        borderBottom: '1px solid rgba(255,255,255,0.07)',
        display: 'flex', alignItems: 'center', gap: 10,
        background: 'rgba(13,32,69,0.6)', flexShrink: 0,
      }}>
        <div style={{
          width: 34, height: 34, borderRadius: 8,
          background: 'linear-gradient(135deg, rgba(14,165,160,0.25), rgba(14,165,160,0.07))',
          border: '1px solid rgba(14,165,160,0.3)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--teal-400)',
        }}>
          <HelpCircle size={17} />
        </div>
        <div style={{ flex: 1 }}>
          <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--ivory-50)' }}>Smart Research Assistant</h3>
          <p style={{ fontSize: 11, color: 'var(--slate-400)' }}>
            Ask me anything about this paper's findings or methods.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {isReady ? (
            <span className="badge badge-green" style={{ fontSize: 10 }}>
              ✓ {qaChunks} chunks indexed
            </span>
          ) : (
            <span className="badge badge-red" style={{ fontSize: 10 }}>
              ✗ Not indexed
            </span>
          )}
          <span className="badge badge-teal" style={{ fontSize: 10 }}>
            <Zap size={9} /> RAG
          </span>
        </div>
      </div>

      {/* Chat messages */}
      <div style={{
        flex: 1, overflowY: 'auto', padding: '14px',
        display: 'flex', flexDirection: 'column', gap: 10, minHeight: 200,
      }}>
        {messages.length === 0 && !loading && (
          <WelcomeState
            suggestions={SUGGESTED_QUESTIONS}
            showSuggestions={showSuggestions}
            onToggle={() => setShowSuggestions(p => !p)}
            onAsk={sendQuestion}
            isReady={isReady}
            qaChunks={qaChunks}
          />
        )}
        {messages.map((msg, i) => <MessageBubble key={i} msg={msg} />)}
        {loading && <TypingIndicator />}
        <div ref={bottomRef} />
      </div>

      {/* Quick suggestions after first message */}
      {messages.length > 0 && isReady && (
        <div style={{
          padding: '8px 14px 0',
          display: 'flex', flexWrap: 'wrap', gap: 5,
          borderTop: '1px solid rgba(255,255,255,0.05)',
          background: 'rgba(7,20,40,0.4)',
        }}>
          {SUGGESTED_QUESTIONS.slice(0, 3).map(q => (
            <button key={q} onClick={() => sendQuestion(q)} disabled={loading}
              style={{
                padding: '4px 10px', borderRadius: 20,
                border: '1px solid rgba(255,255,255,0.09)',
                background: 'transparent', color: 'var(--slate-400)',
                fontSize: 11, cursor: 'pointer', transition: 'all 0.15s', whiteSpace: 'nowrap',
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(14,165,160,0.4)'; e.currentTarget.style.color = 'var(--teal-300)' }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.09)'; e.currentTarget.style.color = 'var(--slate-400)' }}
            >
              {q.length > 36 ? q.slice(0, 34) + '…' : q}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div style={{ padding: '10px 14px 14px', background: 'rgba(7,20,40,0.6)', flexShrink: 0 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isReady ? "Ask about the paper… (Enter to send)" : "Upload and analyze a paper first…"}
            disabled={loading || !isReady}
            rows={1}
            style={{
              flex: 1, padding: '10px 13px', borderRadius: 10,
              border: '1px solid rgba(255,255,255,0.1)',
              background: 'rgba(13,32,69,0.7)', color: 'var(--ivory-50)',
              fontSize: 13, fontFamily: 'var(--font-body)', outline: 'none',
              resize: 'none', lineHeight: 1.5, transition: 'border-color 0.2s',
              maxHeight: 80, overflowY: 'auto',
            }}
            onFocus={e => e.currentTarget.style.borderColor = 'rgba(14,165,160,0.5)'}
            onBlur={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'}
          />
          <button
            className="btn btn-primary"
            onClick={() => sendQuestion()}
            disabled={loading || !input.trim() || !isReady}
            style={{ padding: '10px 14px', borderRadius: 10, flexShrink: 0 }}
          >
            {loading ? <span className="spinner" style={{ width: 16, height: 16 }} /> : <Send size={16} />}
          </button>
        </div>
        <p style={{ fontSize: 10, color: 'var(--slate-400)', marginTop: 6, textAlign: 'center' }}>
          Answers extracted from uploaded paper only · Not medical advice
        </p>
      </div>
    </div>
  )
}

function WelcomeState({ suggestions, showSuggestions, onToggle, onAsk, isReady, qaChunks }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {isReady ? (
        <div style={{
          padding: '13px 15px', borderRadius: 14,
          background: 'rgba(14,165,160,0.07)', border: '1px solid rgba(14,165,160,0.15)',
          fontSize: 13, color: 'var(--slate-300)', lineHeight: 1.65,
        }}>
          <p style={{ marginBottom: 5, fontWeight: 600, color: 'var(--teal-300)' }}>
            🔬 Paper loaded — {qaChunks} passages indexed!
          </p>
          <p>
            I've scanned the document and I'm ready to help. I'll search through the text to find 
            <strong style={{ color: 'var(--ivory-100)' }}>exact evidence</strong> for your questions.
          </p>
        </div>
      ) : (
        <div style={{
          padding: '13px 15px', borderRadius: 14,
          background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.2)',
          fontSize: 13, color: 'var(--slate-300)', lineHeight: 1.65,
        }}>
          <p style={{ marginBottom: 5, fontWeight: 600, color: '#f87171' }}>
            ⚠️ No document indexed yet
          </p>
          <p>
            Upload a paper above and click <strong style={{ color: 'var(--ivory-100)' }}>Analyze Paper</strong>.
            The RAG index builds automatically — then ask questions here.
          </p>
        </div>
      )}

      {isReady && (<>
        <button onClick={onToggle} style={{
          display: 'flex', alignItems: 'center', gap: 5,
          background: 'none', border: 'none', cursor: 'pointer',
          color: 'var(--slate-400)', fontSize: 10, fontFamily: 'var(--font-mono)',
          letterSpacing: '0.08em', textTransform: 'uppercase', padding: '0 0 4px 0',
        }}>
          <BookOpen size={10} />
          Suggested Questions
          {showSuggestions ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
        </button>

        {showSuggestions && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {suggestions.map(q => (
              <button key={q} onClick={() => onAsk(q)}
                style={{
                  padding: '9px 13px', borderRadius: 10,
                  border: '1px solid rgba(255,255,255,0.08)',
                  background: 'rgba(13,32,69,0.3)', color: 'var(--slate-300)',
                  fontSize: 13, cursor: 'pointer', textAlign: 'left',
                  transition: 'all 0.15s', lineHeight: 1.4,
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = 'rgba(14,165,160,0.08)'
                  e.currentTarget.style.borderColor = 'rgba(14,165,160,0.25)'
                  e.currentTarget.style.color = 'var(--ivory-100)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = 'rgba(13,32,69,0.3)'
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'
                  e.currentTarget.style.color = 'var(--slate-300)'
                }}
              >
                {q}
              </button>
            ))}
          </div>
        )}
      </>)}
    </div>
  )
}

function MessageBubble({ msg }) {
  const [showSources, setShowSources] = useState(false)
  const isUser = msg.role === 'user'
  const methodInfo = METHOD_LABELS[msg.meta?.method] || METHOD_LABELS.heuristic_fallback

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      alignItems: isUser ? 'flex-end' : 'flex-start',
      gap: 5, animation: 'fadeInUp 0.2s ease forwards',
    }}>
      <div style={{
        maxWidth: '88%', padding: '10px 14px',
        borderRadius: isUser ? '15px 15px 3px 15px' : '15px 15px 15px 3px',
        background: isUser
          ? 'linear-gradient(135deg, rgba(14,165,160,0.28), rgba(14,165,160,0.12))'
          : 'rgba(13,32,69,0.75)',
        border: isUser ? '1px solid rgba(14,165,160,0.3)' : '1px solid rgba(255,255,255,0.07)',
        fontSize: 13, color: 'var(--ivory-100)', lineHeight: 1.7,
      }}>
        {msg.text}
      </div>

      {!isUser && msg.meta && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingLeft: 4, flexWrap: 'wrap' }}>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            padding: '2px 8px', borderRadius: 20,
            background: `${methodInfo.color}14`,
            border: `1px solid ${methodInfo.color}30`,
            color: methodInfo.color, fontSize: 10, fontFamily: 'var(--font-mono)',
          }}>
            {methodInfo.icon}{methodInfo.label}
          </span>

          {msg.meta.confidence != null && msg.meta.method !== 'error' && (
            <span style={{ fontSize: 10, color: 'var(--slate-400)' }}>
              {msg.meta.confidence > 0.6 ? 'High' : msg.meta.confidence > 0.3 ? 'Medium' : 'Low'} certainty
            </span>
          )}

          {msg.meta.source_chunks?.length > 0 && (
            <button onClick={() => setShowSources(p => !p)}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 4,
                color: 'var(--slate-400)', fontSize: 10,
                fontFamily: 'var(--font-mono)', transition: 'color 0.15s',
              }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--teal-300)'}
              onMouseLeave={e => e.currentTarget.style.color = 'var(--slate-400)'}
            >
              {showSources ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
              {showSources ? 'Hide' : 'View'} sources ({msg.meta.source_chunks.length})
            </button>
          )}
        </div>
      )}

      {!isUser && showSources && msg.meta?.source_chunks?.length > 0 && (
        <div style={{ maxWidth: '92%', display: 'flex', flexDirection: 'column', gap: 6, paddingLeft: 4 }}>
          {msg.meta.source_chunks.map((chunk, i) => (
            <div key={i} style={{
              padding: '9px 12px', borderRadius: 10,
              background: 'rgba(7,20,40,0.6)',
              border: '1px solid rgba(255,255,255,0.06)',
              borderLeft: '3px solid rgba(14,165,160,0.4)',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                <span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--teal-500)', letterSpacing: '0.06em' }}>
                  SOURCE {i + 1}
                </span>
                <span style={{ fontSize: 10, color: 'var(--slate-400)', fontFamily: 'var(--font-mono)' }}>
                  {Math.min(100, Math.round(chunk.relevance * 100))}% relevance
                </span>
              </div>
              <p style={{ fontSize: 12, color: 'var(--slate-300)', lineHeight: 1.6, fontStyle: 'italic' }}>
                "{chunk.text.length > 240 ? chunk.text.slice(0, 238) + '…' : chunk.text}"
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function TypingIndicator() {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 5,
      padding: '10px 14px', borderRadius: '15px 15px 15px 3px',
      background: 'rgba(13,32,69,0.75)', border: '1px solid rgba(255,255,255,0.07)',
      width: 'fit-content', alignSelf: 'flex-start',
    }}>
      {[0, 1, 2].map(i => (
        <div key={i} style={{
          width: 6, height: 6, borderRadius: '50%', background: 'var(--teal-400)',
          animation: `pulse-teal 1.2s ${i * 0.2}s ease-in-out infinite`,
        }} />
      ))}
      <span style={{ fontSize: 11, color: 'var(--slate-400)', marginLeft: 4 }}>
        Searching & extracting…
      </span>
    </div>
  )
}