import { useState } from 'react'

import { joinUrl } from './net/room'
import { QrCode } from './QrCode'
import type { Intent, View } from './referee'

interface Props {
  /** Null until there is an arena to invite people to. */
  code: string | null
  view: View | null
  notice: string | null
  onLeave: () => void
  leaveLabel?: string
  send?: (intent: Intent) => void
}

/** Shown whenever there are not two people to fight. */
export function Lobby({ code, view, notice, onLeave, leaveLabel = 'Back', send }: Props) {
  const waiting = view && [...view.names.filter((n) => n !== null), ...view.queue]
  return (
    <main className="menu">
      <h1>FrankenFighter</h1>
      {notice && <p role="alert">{notice}</p>}
      {!notice && !code && <p role="status">Opening the arena…</p>}
      {code && <Invite code={code} />}
      {waiting && !notice && (
        <p role="status">
          {waiting.length ? `Ready to fight: ${waiting.join(', ')}. ` : 'Nobody is in the queue. '}
          The first match starts when two players are in.
        </p>
      )}
      {view?.sittingOut && send && (
        <button type="button" className="go" onClick={() => send({ t: 'sit', out: false })}>
          Join the queue
        </button>
      )}
      <button type="button" onClick={onLeave}>
        {leaveLabel}
      </button>
    </main>
  )
}

export function Invite({ code }: { code: string }) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl(code))
      setCopied('yes')
    } catch {
      // Browsers only allow copying on secure pages.
      setCopied('no')
    }
    setTimeout(() => setCopied(null), 2500)
  }
  return (
    <div className="invite">
      <p>Scan to join, or type the code</p>
      <QrCode value={joinUrl(code)} />
      <strong className="code">{code}</strong>
      <button type="button" onClick={copy}>
        {copied === 'yes' ? 'Copied' : copied === 'no' ? 'Could not copy' : 'Copy link'}
      </button>
    </div>
  )
}
