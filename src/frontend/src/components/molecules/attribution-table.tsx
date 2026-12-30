import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/atoms/table';
import type { AttributionRow } from '@/lib/admin';
import { formatCount } from '@/lib/format';

export function AttributionTable({ caption, column, rows, empty }: { caption: string; column: string; rows: AttributionRow[]; empty: string }) {
  if (rows.length === 0) return <p className="py-3 text-sm text-muted-foreground">{empty}</p>;
  const numbers = (row: AttributionRow) => [row.visits, row.cvDownloads, row.contactClicks];
  return (
    <Table>
      <caption className="sr-only">{caption}</caption>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-0">{column}</TableHead>
          {['Visits', 'CV', 'Contact'].map((name) => (
            <TableHead key={name} className="text-right last:pr-0">
              {name}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.key}>
            <TableCell className="max-w-56 truncate pl-0">{row.key}</TableCell>
            {numbers(row).map((n, i) => (
              <TableCell key={i} className="tabular text-right last:pr-0">
                {formatCount(n)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
