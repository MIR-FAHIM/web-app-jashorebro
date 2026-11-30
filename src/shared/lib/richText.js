// Product descriptions can arrive as HTML from imports or rich-text editors
// (e.g. "<p>…</p><p><br></p><p>&nbsp;feature</p>"). These helpers turn that
// into safe, tidy markup for display, or into plain text for short previews.
// No dependency: an allowlist walk over a DOMParser tree. Anything not in the
// allowlist is unwrapped (its text kept) or, for active content, dropped.

const ALLOWED = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'blockquote', 'a', 'span', 'div'])
const DROPPED = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'svg', 'math', 'form', 'input', 'button', 'select', 'textarea', 'img', 'video', 'audio', 'link', 'meta', 'head', 'title'])
const HEADING_REMAP = { h1: 'h3', h2: 'h3', h5: 'h4', h6: 'h4' }
const SAFE_HREF = /^(https?:|mailto:|tel:|\/)/i
const LIST_ITEM_MAX = 60
const NBSP = new RegExp(String.fromCharCode(160), 'g')

export const looksLikeHtml = (value) => typeof value === 'string' && /<\/?[a-z][\s\S]*?>|&(nbsp|amp|lt|gt|quot|#\d+);/i.test(value)

const parse = (html) => new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html').body

const normalizeText = (text) => text.replace(NBSP, ' ').replace(/[ \t]+/g, ' ')

function cleanNode(node, doc) {
  if (node.nodeType === Node.TEXT_NODE) return doc.createTextNode(normalizeText(node.textContent))
  if (node.nodeType !== Node.ELEMENT_NODE) return null
  const rawTag = node.tagName.toLowerCase()
  if (DROPPED.has(rawTag)) return null
  const tag = HEADING_REMAP[rawTag] || rawTag
  const children = [...node.childNodes].map((child) => cleanNode(child, doc)).filter(Boolean)
  if (!ALLOWED.has(tag)) {
    const fragment = doc.createDocumentFragment()
    children.forEach((child) => fragment.appendChild(child))
    return fragment
  }
  const out = doc.createElement(tag === 'div' ? 'p' : tag)
  if (tag === 'a') {
    const href = (node.getAttribute('href') || '').trim()
    if (!SAFE_HREF.test(href)) {
      const fragment = doc.createDocumentFragment()
      children.forEach((child) => fragment.appendChild(child))
      return fragment
    }
    out.setAttribute('href', href)
    out.setAttribute('target', '_blank')
    out.setAttribute('rel', 'noopener noreferrer nofollow')
  }
  children.forEach((child) => out.appendChild(child))
  return out
}

const isBlankParagraph = (el) => el.tagName === 'P' && el.textContent.trim() === ''

// Editors often write feature lists as one short <p> per line. A run of three
// or more short paragraphs (between blank lines) reads better as a list.
function groupShortParagraphs(root, doc) {
  const blocks = [...root.childNodes]
  const result = []
  let run = []
  const flush = () => {
    if (run.length >= 3) {
      const list = doc.createElement('ul')
      list.className = 'rich-text-features'
      run.forEach((p) => {
        const li = doc.createElement('li')
        while (p.firstChild) li.appendChild(p.firstChild)
        list.appendChild(li)
      })
      result.push(list)
    } else result.push(...run)
    run = []
  }
  for (const node of blocks) {
    const isShortParagraph = node.nodeType === Node.ELEMENT_NODE && node.tagName === 'P' && !isBlankParagraph(node)
      && node.textContent.trim().length <= LIST_ITEM_MAX && !node.querySelector('br')
    if (isShortParagraph) { run.push(node); continue }
    flush()
    result.push(node)
  }
  flush()
  root.replaceChildren(...result)
}

function trimEdges(root) {
  root.querySelectorAll('p, li, h3, h4').forEach((el) => {
    const first = el.firstChild
    const last = el.lastChild
    if (first?.nodeType === Node.TEXT_NODE) first.textContent = first.textContent.replace(/^\s+/, '')
    if (last?.nodeType === Node.TEXT_NODE) last.textContent = last.textContent.replace(/\s+$/, '')
  })
}

export function sanitizeRichText(html) {
  if (!html || typeof DOMParser === 'undefined') return ''
  const source = parse(String(html))
  const doc = source.ownerDocument
  const root = doc.createElement('div')
  ;[...source.childNodes].forEach((child) => {
    const cleaned = cleanNode(child, doc)
    if (cleaned) root.appendChild(cleaned)
  })
  // Stray top-level text (no wrapping <p>) becomes its own paragraph.
  ;[...root.childNodes].forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      if (!child.textContent.trim()) return child.remove()
      const p = doc.createElement('p')
      root.replaceChild(p, child)
      p.appendChild(child)
    }
  })
  trimEdges(root)
  groupShortParagraphs(root, doc)
  // Blank paragraphs were only spacing; CSS handles spacing now.
  root.querySelectorAll('p').forEach((p) => { if (isBlankParagraph(p)) p.remove() })
  return root.innerHTML
}

export function richTextToPlain(value) {
  if (!value) return ''
  if (!looksLikeHtml(value) || typeof DOMParser === 'undefined') return String(value)
  const withBreaks = String(value).replace(/<\/(p|div|li|h[1-6])>|<br\s*\/?>/gi, '$&\n')
  return parse(withBreaks).textContent.replace(NBSP, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim()
}
