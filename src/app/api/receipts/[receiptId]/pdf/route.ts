import { NextResponse } from 'next/server';
import {
  assertParentOwnsStudent,
  getStudentForProfile,
  requireActiveRole
} from '@/lib/portal-auth';
import { generateReceiptPdfBytes, type ReceiptSnapshot } from '@/lib/receipt-pdf';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ receiptId: string }> }
) {
  const { receiptId } = await params;
  const auth = await requireActiveRole(['admin', 'parent', 'student']);
  if (!auth.ok) {
    const status = auth.reason === 'unconfigured' ? 503 : auth.reason === 'unauthenticated' ? 401 : 403;
    return NextResponse.json({ error: `Access denied (${auth.reason})` }, { status });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Database unconfigured' }, { status: 503 });

  const { data: receipt } = await admin
    .from('receipts')
    .select('id, receipt_number, student_id, snapshot')
    .eq('id', receiptId)
    .maybeSingle<{
      id: string;
      receipt_number: string;
      student_id: string;
      snapshot: ReceiptSnapshot;
    }>();

  if (!receipt) return NextResponse.json({ error: 'Receipt not found' }, { status: 404 });

  if (auth.profile.role === 'parent') {
    const owns = await assertParentOwnsStudent(auth.userId, receipt.student_id);
    if (!owns) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  } else if (auth.profile.role === 'student') {
    const self = await getStudentForProfile(auth.userId);
    if (!self || self.id !== receipt.student_id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const pdfBytes = await generateReceiptPdfBytes(receipt.snapshot);
  const safeName = receipt.receipt_number.replace(/[^A-Za-z0-9-_]/g, '');

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${safeName}.pdf"`,
      'Cache-Control': 'private, no-store'
    }
  });
}
