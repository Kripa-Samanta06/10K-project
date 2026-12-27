-- 0003_portal_academic_and_payments.sql
-- Phase 2 tables provisioned cleanly now: attendance, materials, lectures, tests (locked answer keys), fees, receipts, audit logs.

CREATE TABLE attendance_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES batches(id) ON DELETE RESTRICT,
  session_date date NOT NULL,
  schedule_id uuid REFERENCES batch_schedules(id) ON DELETE SET NULL,
  marked_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  marked_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (batch_id, session_date, schedule_id)
);

CREATE TABLE attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  status attendance_status NOT NULL,
  note text,
  absence_alert_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, student_id)
);

CREATE TRIGGER trg_attendance_records_updated_at
  BEFORE UPDATE ON attendance_records
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE study_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  subject jsonb NOT NULL CHECK (is_valid_i18n_text(subject, true)),
  title jsonb NOT NULL CHECK (is_valid_i18n_text(title, true)),
  description jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (is_valid_i18n_text(description, false)),
  storage_bucket text NOT NULL DEFAULT 'study-materials',
  storage_path text NOT NULL,
  mime_type text NOT NULL,
  file_size_bytes bigint NOT NULL CHECK (file_size_bytes > 0),
  uploaded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE recorded_lectures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid REFERENCES batches(id) ON DELETE CASCADE,
  course_id uuid REFERENCES courses(id) ON DELETE SET NULL,
  subject jsonb NOT NULL CHECK (is_valid_i18n_text(subject, true)),
  title jsonb NOT NULL CHECK (is_valid_i18n_text(title, true)),
  description jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (is_valid_i18n_text(description, false)),
  provider lecture_provider NOT NULL,
  external_video_id text NOT NULL,
  duration_seconds int CHECK (duration_seconds IS NULL OR duration_seconds > 0),
  is_free boolean NOT NULL DEFAULT false,
  recorded_on date,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (is_free = true OR batch_id IS NOT NULL)
);

-- Online tests (correct answers isolated in test_answer_keys)
CREATE TABLE tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  subject jsonb NOT NULL CHECK (is_valid_i18n_text(subject, true)),
  title jsonb NOT NULL CHECK (is_valid_i18n_text(title, true)),
  instructions jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (is_valid_i18n_text(instructions, false)),
  duration_minutes int NOT NULL CHECK (duration_minutes > 0),
  total_marks numeric(8,2) NOT NULL CHECK (total_marks > 0),
  window_start_at timestamptz NOT NULL,
  window_end_at timestamptz NOT NULL,
  shuffle_questions boolean NOT NULL DEFAULT false,
  show_solutions_after_close boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'closed')),
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (window_end_at > window_start_at)
);

CREATE TRIGGER trg_tests_updated_at
  BEFORE UPDATE ON tests
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE test_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  sort_order int NOT NULL,
  type question_type NOT NULL,
  prompt jsonb NOT NULL CHECK (is_valid_i18n_text(prompt, true)),
  image_storage_path text,
  -- Options JSON MUST contain only id and localized label (never is_correct)
  options jsonb,
  marks numeric(6,2) NOT NULL CHECK (marks > 0),
  negative_marks numeric(6,2) NOT NULL DEFAULT 0 CHECK (negative_marks >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Answer keys table: NEVER readable by students or parents under RLS
CREATE TABLE test_answer_keys (
  question_id uuid PRIMARY KEY REFERENCES test_questions(id) ON DELETE CASCADE,
  correct_option_ids text[],
  numeric_value numeric(18,6),
  numeric_tolerance numeric(18,6) NOT NULL DEFAULT 0,
  explanation jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (is_valid_i18n_text(explanation, false)),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE test_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL REFERENCES tests(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  started_at timestamptz NOT NULL DEFAULT now(),
  server_deadline_at timestamptz NOT NULL,
  submitted_at timestamptz,
  status attempt_status NOT NULL DEFAULT 'in_progress',
  score numeric(8,2),
  max_score numeric(8,2) NOT NULL,
  subject_breakdown jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (test_id, student_id),
  CHECK (server_deadline_at > started_at)
);

CREATE TABLE test_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES test_attempts(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES test_questions(id) ON DELETE CASCADE,
  selected_option_ids text[],
  numeric_response numeric(18,6),
  is_marked_for_review boolean NOT NULL DEFAULT false,
  is_correct boolean,
  marks_awarded numeric(6,2),
  saved_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (attempt_id, question_id)
);

-- Fees, Razorpay orders, verified payments, refunds, gapless receipts, append-only audits
CREATE TABLE fee_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid UNIQUE NOT NULL REFERENCES enrollments(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  gross_amount_paise bigint NOT NULL CHECK (gross_amount_paise >= 0),
  discount_amount_paise bigint NOT NULL DEFAULT 0 CHECK (discount_amount_paise >= 0),
  discount_reason text,
  net_amount_paise bigint NOT NULL CHECK (net_amount_paise = gross_amount_paise - discount_amount_paise),
  tax_amount_paise bigint NOT NULL DEFAULT 0 CHECK (tax_amount_paise >= 0),
  approved_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_fee_plans_updated_at
  BEFORE UPDATE ON fee_plans
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE fee_installments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fee_plan_id uuid NOT NULL REFERENCES fee_plans(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  sequence_no int NOT NULL CHECK (sequence_no > 0),
  label jsonb NOT NULL CHECK (is_valid_i18n_text(label, true)),
  due_date date NOT NULL,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  paid_paise bigint NOT NULL DEFAULT 0 CHECK (paid_paise >= 0 AND paid_paise <= amount_paise),
  status installment_status NOT NULL DEFAULT 'pending',
  reminder_last_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (fee_plan_id, sequence_no)
);

CREATE TRIGGER trg_fee_installments_updated_at
  BEFORE UPDATE ON fee_installments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE payment_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  installment_ids uuid[] NOT NULL,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  currency text NOT NULL DEFAULT 'INR',
  razorpay_order_id text UNIQUE NOT NULL,
  idempotency_key text UNIQUE NOT NULL,
  status text NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'attempted', 'paid', 'expired', 'failed')),
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_order_id uuid REFERENCES payment_orders(id) ON DELETE SET NULL,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  method payment_method NOT NULL,
  status payment_status NOT NULL,
  provider_payment_id text UNIQUE,
  provider_signature_verified boolean NOT NULL DEFAULT false,
  reference_note text,
  received_at timestamptz NOT NULL DEFAULT now(),
  recorded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE payment_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
  installment_id uuid NOT NULL REFERENCES fee_installments(id) ON DELETE RESTRICT,
  allocated_paise bigint NOT NULL CHECK (allocated_paise > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (payment_id, installment_id)
);

CREATE TABLE refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
  provider_refund_id text UNIQUE,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  reason text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'processed', 'failed')),
  processed_at timestamptz,
  initiated_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  event_id text NOT NULL,
  event_type text NOT NULL,
  payload_hash text NOT NULL,
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'processed', 'ignored', 'failed')),
  error_message text,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  UNIQUE (provider, event_id)
);

CREATE TABLE receipt_counters (
  financial_year text PRIMARY KEY,
  last_number bigint NOT NULL DEFAULT 0
);

CREATE OR REPLACE FUNCTION next_receipt_number(p_financial_year text, p_prefix text DEFAULT 'REC')
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_next bigint;
BEGIN
  INSERT INTO receipt_counters (financial_year, last_number)
  VALUES (p_financial_year, 1)
  ON CONFLICT (financial_year) DO UPDATE
    SET last_number = receipt_counters.last_number + 1
  RETURNING last_number INTO v_next;

  RETURN p_prefix || '-' || p_financial_year || '-' || lpad(v_next::text, 5, '0');
END;
$$;

CREATE TABLE receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number text UNIQUE NOT NULL,
  payment_id uuid UNIQUE NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  snapshot jsonb NOT NULL,
  pdf_storage_path text,
  issued_at timestamptz NOT NULL DEFAULT now()
);

-- Append-only audit logs
CREATE TABLE fee_audit_logs (
  id bigserial PRIMARY KEY,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  before_state jsonb,
  after_state jsonb,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE admin_audit_logs (
  id bigserial PRIMARY KEY,
  actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_table text NOT NULL,
  target_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION forbid_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only; % is not allowed', TG_TABLE_NAME, TG_OP;
END;
$$;

CREATE TRIGGER trg_fee_audit_immutable
  BEFORE UPDATE OR DELETE ON fee_audit_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();

CREATE TRIGGER trg_admin_audit_immutable
  BEFORE UPDATE OR DELETE ON admin_audit_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();

CREATE TRIGGER trg_receipts_immutable
  BEFORE DELETE ON receipts
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
