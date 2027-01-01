const { createHash } = require('node:crypto')

function fileScope(name, text) {
  if (!name || /[\x00-\x1f\\]|(^|\/)(\.|node_modules\/|target\/|dist\/|build\/|vendor\/)|credential|secret|private.key|\.(pem|key|pfx|p12|keystore|lock)$/i.test(name)
      || !/\.(rs|[cm]?[jt]sx?|dart|py|rb|go|java|cs|php|swift|cpp|hpp|c|h|kt|scala|sh|vue|svelte|html|css|scss|sql|exs?|lua|zig|fs|pl|r)$/i.test(name))
    throw Error('Sélectionne un fichier source du projet, hors des dossiers générés.')
  if (!text.trim() || text.includes('\0') || text.length > 24000)
    throw Error('Fichier vide, binaire ou trop volumineux. Choisis un diff Git.')
  if (/-----BEGIN [^\n]*PRIVATE KEY|(?:password|passwd|secret|token|api[_-]?key|authorization)\s*["']?\s*[:=]|(?:github_pat_|gh[pousr]_|sk-|AKIA)[\w-]{10,}|:\/\/[^/\s]+@|bearer\s+\S+/i.test(text))
    throw Error('Envoi bloqué. Le fichier semble contenir une donnée sensible.')
  return {
    patches: {['file:' + name]: text},
    snapshot: createHash('sha256').update(name).update('\0').update(text).digest('hex'),
    partial: false
  }
}

function files(data) {
  return [...new Set(Object.keys(data.patches).map(label => label.slice(label.indexOf(':') + 1)))]
}

function validated(value, n, data) {
  const clean = (s, max) => {
    if (typeof s !== 'string' || s.length > max || !s.trim()) throw Error('Texte de revue invalide.')
    return s.trim()
  }
  if (!value || !Array.isArray(value.checks) || value.checks.length !== n ||
      !value.checks.every(c => ['ok','fix','unknown'].includes(c)) ||
      !Array.isArray(value.findings) || value.findings.length > 8 ||
      (value.checks.includes('fix') && !value.findings.length)) throw Error('Réponse de revue incomplète.')
  const paths = files(data)
  return {
    files: paths,
    checks: value.checks.map(c => data.partial && c === 'ok' ? 'unknown' : c),
    summary: clean(value.summary,500),
    findings: value.findings.map(f => {
      if (!paths.includes(f.file) || !Number.isSafeInteger(f.line) || f.line < 0)
        throw Error('Le mentor a cité une référence hors du périmètre. Relance la revue.')
      return {
        file: f.file, line: f.line, blocking: f.blocking !== false, title: clean(f.title,140), detail: clean(f.detail,500),
        hint: clean(f.hint,350), test: clean(f.test,350)
      }
    })
  }
}
module.exports = { fileScope, files, validated }
