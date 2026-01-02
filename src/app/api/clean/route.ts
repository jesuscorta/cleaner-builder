import { NextResponse } from 'next/server';
import { cleanShortcodes } from '@/lib/cleanShortcodes';

type ParsedCsv = {
  headers: string[];
  rows: string[][];
};

const parseCsv = (text: string): ParsedCsv => {
  const records: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (char === '"') {
      const isEscapedQuote = inQuotes && text[i + 1] === '"';
      if (isEscapedQuote) {
        field += '"';
        i += 1;
        continue;
      }

      inQuotes = !inQuotes;
      continue;
    }

    if (char === ',' && !inQuotes) {
      row.push(field);
      field = '';
      continue;
    }

    if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && text[i + 1] === '\n') {
        i += 1;
      }
      row.push(field);
      field = '';
      records.push(row);
      row = [];
      continue;
    }

    field += char;
  }

  if (inQuotes) {
    throw new Error('CSV has an unclosed quote');
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    records.push(row);
  }

  if (!records.length) {
    throw new Error('CSV file is empty');
  }

  const headers = records[0].map((header) => header.trim());
  const rows = records.slice(1).map((record) => {
    const normalized = [...record];
    while (normalized.length < headers.length) {
      normalized.push('');
    }
    return normalized.slice(0, headers.length);
  });

  return { headers, rows };
};

const buildCsv = (headers: string[], rows: string[][]): string => {
  const escapeField = (value: string) => {
    const safe = value ?? '';
    if (/["\n,\r]/.test(safe)) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  };

  const headerLine = headers.map(escapeField).join(',');
  const rowLines = rows.map((row) => row.map((value) => escapeField(value ?? '')).join(','));

  return [headerLine, ...rowLines].join('\n');
};

export async function POST(request: Request) {
  const contentType = request.headers.get('content-type') || '';

  try {
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('csv');

      if (!(file instanceof File)) {
        return NextResponse.json({ error: 'Se requiere un archivo CSV en el campo "csv".' }, { status: 400 });
      }

      const csvText = await file.text();
      const { headers, rows } = parseCsv(csvText);

      const contentIndex = headers.findIndex((header) => header.toLowerCase() === 'content');
      if (contentIndex === -1) {
        return NextResponse.json({ error: 'El CSV debe incluir la columna "content".' }, { status: 400 });
      }

      const cleanedRows = rows.map((row) => {
        const updated = [...row];
        updated[contentIndex] = cleanShortcodes(row[contentIndex] || '');
        return updated;
      });

      const body = buildCsv(headers, cleanedRows);

      return new NextResponse(body, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="cleaned.csv"',
        },
      });
    }

    const payload = await request.json();
    if (!payload?.content || typeof payload.content !== 'string') {
      return NextResponse.json({ error: 'El cuerpo debe incluir "content" como string.' }, { status: 400 });
    }

    const cleaned = cleanShortcodes(payload.content);
    return NextResponse.json({ cleaned });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'No se pudo limpiar el contenido.' }, { status: 500 });
  }
}
