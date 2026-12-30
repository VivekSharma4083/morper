import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, CheckCircle, Copy, ExternalLink, MessagesSquare, Sparkles } from 'lucide-react'
import './connections.css'

type Status = {
  writer: string
  configured: boolean
  stored: boolean
  automatic: boolean
  verified?: boolean
  code?: string
}
const requestText =
  'Hi r/Devvit team, I’m building Morper, a personal, noncommercial web app for movie and web series guides. It runs outside Reddit and has no university affiliation. I understand new public Data API requests have closed.\n\nIs there a supported way for a viewer to find relevant discussions by title and season and open the original threads on Reddit? I’m happy to use links only. I’d also like to know whether any approved integration permits local ranking and display of brief attributed excerpts. Reddit content would never go into the generative guide writer or model training. I haven’t enabled live data collection.\n\nIf external access isn’t available, is there a supported Devvit option for this use case? Thank you.'
const errors: Record<string, string> = {
  invalid:
    'Reddit rejected the credentials. Check the client ID and secret for your approved confidential app.',
  form: 'Enter your Reddit username, client ID and secret, and confirm approval.',
  limited: 'Reddit is rate limiting requests. Wait a minute before testing again.',
  denied: 'Reddit denied access. Check that your app is approved for external read access.',
  offline: 'The connection could not be verified. Check your network and try again.',
  missing: 'No Reddit credentials are configured.',
}
export function Connections() {
  const [status, set] = useState<Status>()
  const [message, notify] = useState('')
  const [busy, wait] = useState(false)
  const [copied, copy] = useState(false)
  const [failed, mark] = useState(false)
  useEffect(() => {
    fetch('/api/connections')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(set)
      .catch(() => mark(true))
  }, [])
  async function submit(action: string, event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    const form = event?.currentTarget
    const values = form ? Object.fromEntries(new FormData(form)) : {}
    wait(true)
    notify('')
    try {
      const r = await fetch('/api/connections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Morper': 'connections' },
        body: JSON.stringify({ ...values, approved: values.approved === 'on', action }),
      })
      const data = (await r.json()) as Status
      if (!data) throw new Error()
      set(data)
      if (data.code) notify(errors[data.code] || errors.offline)
      else {
        form?.reset()
        notify(
          action === 'disconnect'
            ? 'Saved credentials removed.'
            : 'Reddit accepted the credentials and discussion search succeeded.',
        )
      }
    } catch {
      notify(errors.offline)
    } finally {
      wait(false)
    }
  }
  return (
    <div className="reader connections">
      <a className="back" href="#Discover">
        <ArrowLeft />
        Discover
      </a>
      <h1>Connections</h1>
      {failed ? (
        <p>Open Morper on this computer using 127.0.0.1 to manage your connections.</p>
      ) : !status ? (
        <p>Checking local configuration…</p>
      ) : (
        <>
          <section>
            <h2>
              <Sparkles />
              Guide writer
            </h2>
            <strong>{status.writer}</strong>
            <p>
              {status.writer.startsWith('LFM')
                ? 'Ready on this computer. The model runs on demand and unloads after 90 seconds of inactivity. No API key or usage fees.'
                : status.writer === 'MiniLM'
                  ? 'Local extractive mode. The generative writer is not configured.'
                  : 'A custom writing service is configured.'}
            </p>
          </section>
          <section>
            <h2>
              <MessagesSquare />
              Reddit discussions
            </h2>
            <strong>
              {status.verified ? (
                <>
                  <CheckCircle />
                  Connected
                </>
              ) : status.configured ? (
                'Credentials configured'
              ) : (
                'Internet Buzz is ready'
              )}
            </strong>
            <p>
              Internet Buzz builds Reddit and Google searches in every LARP guide without credentials.
              Importing posts and replies requires an approved connection. Catch-up skips discussions.
            </p>
            {status.configured && (
              <div className="buttons">
                <button disabled={busy} className="secondary" onClick={() => submit('test')}>
                  Test connection
                </button>
                {status.stored && (
                  <button disabled={busy} className="back" onClick={() => submit('disconnect')}>
                    Remove saved credentials
                  </button>
                )}
              </div>
            )}
            {status.configured && (
              <small>
                {status.automatic
                  ? 'Morper renews app access automatically.'
                  : 'Your environment uses a fixed token. Provide approved app credentials for automatic renewal.'}
              </small>
            )}
            {!status.configured && (
              <>
                <h3>1. Check eligibility</h3>
                <p>
                  Reddit closed new public API requests on October 31, 2026. Personal projects like
                  Morper can ask r/Devvit about supported options. Discussion links still work without
                  API credentials.
                </p>
                <div className="buttons">
                  <a className="ref" href="/reddit-request.html" target="_blank" rel="noreferrer">
                    Review developer inquiry <ExternalLink />
                  </a>
                  <a
                    className="ref"
                    target="_blank"
                    rel="noreferrer"
                    href="https://www.reddit.com/r/redditdev/comments/1xulk8k/data_api_migration_reminder_register_your_apps/"
                  >
                    Reddit’s announcement <ExternalLink />
                  </a>
                  <a
                    className="ref"
                    target="_blank"
                    rel="noreferrer"
                    href="https://support.reddithelp.com/hc/en-us/articles/42728983564564-Responsible-Builder-Policy"
                  >
                    Reddit’s policy <ExternalLink />
                  </a>
                </div>
                <details className="paste">
                  <summary>Review unsent question for r/Devvit</summary>
                  <p>{requestText}</p>
                  <button
                    className="back"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(requestText)
                        copy(true)
                      } catch {
                        notify('Select the text above to copy it manually.')
                      }
                    }}
                  >
                    <Copy />
                    {copied ? 'Copied' : 'Copy draft'}
                  </button>
                </details>
              </>
            )}
            <details className="credentials" open={!status.configured}>
              <summary>
                {status.configured ? 'Update credentials' : '2. Connect an approved app'}
              </summary>
              <p>
                Use a confidential Reddit app approved for this use. The app secret is different from
                your Reddit password.
              </p>
              <form onSubmit={(e) => submit('connect', e)} autoComplete="off">
                <label>
                  Reddit username
                  <input name="user" required placeholder="Your username" autoComplete="off" />
                </label>
                <label>
                  Client ID
                  <input name="id" required autoComplete="off" />
                </label>
                <label>
                  Client secret
                  <input name="secret" type="password" required autoComplete="new-password" />
                </label>
                <label className="confirm">
                  <input type="checkbox" required name="approved" />
                  Reddit has approved Morper’s use of posts and comments, including local excerpt
                  selection.
                </label>
                <small>
                  Morper tests credentials with Reddit before saving them in a plain-text file under your
                  Windows user profile (%LOCALAPPDATA%/Morper/reddit.json). Only use this on a private
                  computer.
                </small>
                <button className="primary" disabled={busy}>
                  {busy ? 'Testing…' : 'Test and connect'}
                </button>
              </form>
            </details>
            {message && (
              <p className="feedback" role="status">
                {message}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  )
}
