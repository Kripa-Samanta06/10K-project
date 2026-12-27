import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const migrationsDir = path.resolve(process.cwd(), 'supabase/migrations');

function readSql(file: string): string {
  return fs.readFileSync(path.join(migrationsDir, file), 'utf8');
}

describe('Supabase migration security invariants', () => {
  const core = readSql('0001_enums_and_core.sql');
  const catalog = readSql('0002_catalog_and_admissions.sql');
  const portal = readSql('0003_portal_academic_and_payments.sql');
  const rls = readSql('0004_rls_and_views.sql');
  const allTablesSql = `${core}\n${catalog}\n${portal}`;

  it('enables Row Level Security on every CREATE TABLE statement', () => {
    const tableMatches = [...allTablesSql.matchAll(/CREATE TABLE\s+([a-z_]+)\s*\(/g)].map(
      (m) => m[1]
    );
    expect(tableMatches.length).toBeGreaterThan(30);

    for (const table of tableMatches) {
      expect(
        rls,
        `Missing ENABLE ROW LEVEL SECURITY for table "${table}"`
      ).toContain(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`);
    }
  });

  it('keeps test_answer_keys strictly inaccessible to students and parents', () => {
    const answerKeyPolicies = rls
      .split('\n')
      .filter((line) => line.includes('ON test_answer_keys'));
    expect(answerKeyPolicies.length).toBe(1);
    expect(answerKeyPolicies[0]).toContain('test_answer_keys_staff_only');
    expect(rls).not.toMatch(/test_answer_keys[\s\S]{0,160}is_student_/);
    expect(rls).not.toMatch(/test_answer_keys[\s\S]{0,160}is_parent_/);
  });

  it('gates public results and testimonials behind active consent_records views', () => {
    expect(rls).toContain('CREATE OR REPLACE VIEW public_results_v');
    expect(rls).toContain('cr.withdrawn_at IS NULL');
    expect(rls).toContain('cn.withdrawn_at IS NULL');
    expect(rls).toContain('CREATE OR REPLACE VIEW public_testimonials_v');
    expect(rls).toContain('ct.withdrawn_at IS NULL');
  });

  it('enforces append-only triggers on fee_audit_logs and admin_audit_logs', () => {
    expect(portal).toContain('trg_fee_audit_immutable');
    expect(portal).toContain('trg_admin_audit_immutable');
    expect(portal).toContain('trg_receipts_immutable');
  });

  it('stores zero direct public read policy on results, testimonials, or enquiries base tables', () => {
    expect(rls).not.toContain('CREATE POLICY results_public_read');
    expect(rls).not.toContain('CREATE POLICY testimonials_public_read');
    expect(rls).not.toContain('CREATE POLICY enquiries_public_read');
  });

  it('keeps money columns in integer paise and includes atomic receipt counter', () => {
    expect(portal).toContain('amount_paise bigint');
    expect(portal).toContain('next_receipt_number');
  });
});
