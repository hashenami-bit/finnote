import { useState } from 'react'
import type { ImportResult } from '@finnote/shared'
import { CheckCircle2 } from 'lucide-react'
import { Button, FormError, Modal, Table, Td, Th } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import { useImportTransactions } from '@/hooks/useTransactions'
import { errorMessage } from '@/services/api'

const MAX_BYTES = 1024 * 1024 // same 1 MB limit as the server

export function ImportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Import from CSV" size="lg">
      <ImportForm onClose={onClose} />
    </Modal>
  )
}

function ImportForm({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const importer = useImportTransactions()
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)

  const choose = (f: File | null) => {
    setResult(null)
    setError(null)
    if (f && f.size > MAX_BYTES) {
      setFile(null)
      setError('This file is larger than 2 MB. Split it into smaller files.')
      return
    }
    setFile(f)
  }

  const submit = async () => {
    if (!file) return
    setError(null)
    try {
      const text = await file.text()
      importer.mutate(text, {
        onSuccess: (r) => {
          setResult(r)
          toast.success(`${r.imported} transaction${r.imported === 1 ? '' : 's'} imported`)
        },
        onError: (e) => setError(errorMessage(e)),
      })
    } catch {
      setError('Could not read this file.')
    }
  }

  if (result) {
    return (
      <div className="space-y-4">
        <p className="flex items-center gap-2 text-sm font-medium">
          <CheckCircle2 aria-hidden className="size-4 text-accent-text" />
          Import finished
        </p>
        <dl className="grid grid-cols-3 gap-3 text-sm">
          <div className="rounded-md bg-sunken p-3">
            <dt className="text-muted">Imported</dt>
            <dd className="num text-lg font-semibold">{result.imported}</dd>
          </div>
          <div className="rounded-md bg-sunken p-3">
            <dt className="text-muted">Already in database (skipped)</dt>
            <dd className="num text-lg font-semibold">{result.duplicates}</dd>
          </div>
          <div className="rounded-md bg-sunken p-3">
            <dt className="text-muted">Rejected</dt>
            <dd className="num text-lg font-semibold">{result.rejected.length}</dd>
          </div>
        </dl>
        {result.rejected.length > 0 && (
          <div className="max-h-56 overflow-auto">
            <Table caption="Rows that were not imported">
              <thead>
                <tr>
                  <Th>Row</Th>
                  <Th>Reason</Th>
                </tr>
              </thead>
              <tbody>
                {result.rejected.map((r) => (
                  <tr key={r.row}>
                    <Td className="num">{r.row}</Td>
                    <Td>{r.reason}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
        <div className="flex justify-end">
          <Button onClick={onClose}>Done</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Choose a CSV file with this header row. Account and category must match names you already have.
      </p>
      <pre className="overflow-x-auto rounded-md bg-sunken p-3 text-xs">date,title,amount,type,account,category,description</pre>
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
        <li>Dates look like 2026-12-07. Type is INCOME or EXPENSE.</li>
        <li>Rows with problems are skipped and listed afterwards. Rows already in your transactions are skipped as duplicates; identical rows inside this file are both imported.</li>
      </ul>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="csv-file" className="text-sm font-medium">
          CSV file
        </label>
        <input
          id="csv-file"
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => choose(e.target.files?.[0] ?? null)}
          className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-field file:bg-surface file:px-3 file:py-2 file:text-sm file:font-medium"
        />
      </div>
      <FormError message={error} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={!file} loading={importer.isPending} onClick={() => void submit()}>
          Import file
        </Button>
      </div>
    </div>
  )
}
