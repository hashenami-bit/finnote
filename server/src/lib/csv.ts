/** Small CSV helpers (RFC 4180). No external package is used. */

/** Cells starting with one of these characters can run as a formula in Excel/Sheets. */
const FORMULA_START = /^[=+\-@\t\r]/

/** Prefix a single quote so spreadsheets show the text instead of running it. */
export function guardFormula(value: string): string {
  return FORMULA_START.test(value) ? `'${value}` : value
}

/** Undo guardFormula (used when re-importing a file we exported ourselves). */
export function unguardFormula(value: string): string {
  return value.startsWith("'") && FORMULA_START.test(value.slice(1)) ? value.slice(1) : value
}

/** Formula guard first, then quote the cell if it holds a comma, quote or line break. */
export function csvCell(value: string): string {
  const safe = guardFormula(value)
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function toCsv(rows: string[][]): string {
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

/**
 * Parses CSV text into rows of cells. Handles quoted cells, "" as an escaped quote,
 * line breaks inside quotes, CRLF or LF line ends and a leading BOM.
 * Throws an Error when a quote is never closed.
 */
/**
 * maxRows stops parsing as soon as the file has more lines than allowed, so a huge file
 * full of line breaks cannot use up the server's memory.
 */
export function parseCsv(input: string, maxRows = Number.POSITIVE_INFINITY): string[][] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false
  let i = 0

  while (i < text.length) {
    const ch = text[i]!
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"' // escaped quote
          i += 2
          continue
        }
        inQuotes = false
      } else {
        cell += ch
      }
    } else if (ch === '"' && cell === '') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++ // CRLF counts as one line end
      row.push(cell)
      rows.push(row)
      if (rows.length > maxRows) throw new Error(`Too many rows. The limit is ${maxRows} lines per file`)
      row = []
      cell = ''
    } else {
      cell += ch
    }
    i++
  }
  if (inQuotes) throw new Error('A quoted value is not closed')
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}
