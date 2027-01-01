const example = {
  id: 'AZK-004', title: 'Ajouter une dépense', demo: true,
  objective: 'Enregistrer une dépense depuis le formulaire.',
  task: 'Valide le montant et la description avant d’ajouter la dépense à la liste. Vide ensuite les deux champs.',
  criteria: ['Le montant est strictement positif.', 'La description contient du texte.', 'La dépense apparaît dans la liste.', 'Les deux champs sont réinitialisés.']
}
const source = `// Azekka · Exercice local Dalil
// Essaie une description composée de trois espaces.
// Modifie la condition de validation puis enregistre.

final expenses = <({double amount, String description})>[];
String amountInput = '';
String description = '';

void submitExpense() {
  final amount = double.tryParse(amountInput);
  if (amount == null || !amount.isFinite || amount <= 0) return;
  if (description.isEmpty) return;

  expenses.add((amount: amount, description: description));
  amountInput = '';
  description = '';
}
`
function exercise(text) {
  // The exercise recognises two known versions. Never evaluate learner code.
  const normalize = s => s.replace(/\r\n/g, '\n').trim()
  const original = normalize(text) === normalize(source)
  const fixed = normalize(text) === normalize(source.replace('description.isEmpty','description.trim().isEmpty'))
  const status = original || fixed ? 'ok' : 'unknown'
  return {
    checks: [status, original ? 'fix' : status, status, status],
    summary: fixed ? 'La validation refuse aussi les descriptions composées uniquement d’espaces.'
      : original ? 'Trois espaces suffisent à valider la description.'
      : 'Cette variante dépasse les deux versions reconnues par l’exercice local.',
    findings: fixed ? [] : [{
      title: original ? 'Description sans texte' : 'Vérification manuelle nécessaire',
      detail: original ? 'Trois espaces forment une chaîne non vide. L’utilisateur peut donc enregistrer une dépense sans libellé lisible.' : 'Pour cet exercice, modifie uniquement le contrôle de la description.',
      hint: 'Quelle méthode de String enlève les espaces aux extrémités avant de tester isEmpty ?',
      test: 'Compare «   » et « Café ». Seule la deuxième saisie doit créer une dépense.'
    }]
  }
}
function validated(value, n, partial) {
  const clean = (s, max) => {
    if (typeof s !== 'string' || s.length > max || !s.trim()) throw Error('Texte de revue invalide.')
    return s.trim()
  }
  if (!Array.isArray(value.checks) || value.checks.length !== n ||
      !value.checks.every(c => ['ok','fix','unknown'].includes(c)) ||
      !Array.isArray(value.findings) || value.findings.length > 8 ||
      (value.checks.includes('fix') && !value.findings.length)) throw Error('Réponse de revue incomplète.')
  return {
    checks: value.checks.map(c => partial && c === 'ok' ? 'unknown' : c),
    summary: clean(value.summary,500),
    findings: value.findings.map(f => ({
      title: clean(f.title,140), detail: clean(f.detail,500),
      hint: clean(f.hint,350), test: clean(f.test,350)
    }))
  }
}
module.exports = {example, source, exercise, validated}
