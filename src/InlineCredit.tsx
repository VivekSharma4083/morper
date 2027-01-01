import { useState } from 'react'
import { Copy, Check } from 'lucide-react'

// Keep attribution available without navigating away or rendering an external page.
export function Credit({
  label,
  url,
  license,
  author,
  profile,
}: {
  label: string
  url?: string
  license?: string
  author?: string
  profile?: string
}) {
  const [state, set] = useState<'idle' | 'copied' | 'manual'>('idle')
  if (!url) return <small>{label}</small>
  async function copy() {
    try {
      await navigator.clipboard.writeText(url!)
      set('copied')
    } catch {
      set('manual')
    }
  }
  return (
    <details className="creditLine">
      <summary>
        {label}
        {author ? ' · ' + author : ''}
        {license ? ' · CC BY-SA ' + license : ''}
      </summary>
      <div>
        <code>{url}</code>
        {profile && <code>{profile}</code>}
        {license && <code>https://creativecommons.org/licenses/by-sa/{license}/</code>}
        <button type="button" onClick={copy}>
          {state === 'copied' ? <Check /> : <Copy />}
          {state === 'copied'
            ? 'Address copied'
            : state === 'manual'
              ? 'Select the address above to copy'
              : 'Copy source address'}
        </button>
      </div>
    </details>
  )
}
