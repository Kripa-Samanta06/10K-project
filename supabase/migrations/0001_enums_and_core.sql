-- 0001_enums_and_core.sql
-- Core enums, extensions, identity profiles, students, parents, consent records, DPDP requests.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Enums
CREATE TYPE app_role AS ENUM ('admin', 'teacher', 'student', 'parent');
CREATE TYPE app_locale AS ENUM ('en', 'hi', 'bn');
CREATE TYPE enquiry_status AS ENUM ('new', 'contacted', 'demo_booked', 'admitted', 'closed');
CREATE TYPE consent_purpose AS ENUM (
  'portal_processing',
  'public_name',
  'public_photo',
  'public_result',
  'public_testimonial',
  'whatsapp_transactional',
  'sms_transactional'
);
CREATE TYPE consent_method AS ENUM (
  'signed_paper_form_uploaded',
  'verified_parent_portal',
  'digilocker_token',
  'admin_verified_otp'
);
CREATE TYPE attendance_status AS ENUM ('present', 'absent', 'late', 'excused');
CREATE TYPE lecture_provider AS ENUM ('youtube_unlisted', 'bunny_stream');
CREATE TYPE question_type AS ENUM ('mcq_single', 'mcq_multi', 'numeric');
CREATE TYPE attempt_status AS ENUM ('in_progress', 'submitted', 'auto_submitted', 'graded');
CREATE TYPE installment_status AS ENUM ('pending', 'partial', 'paid', 'overdue', 'waived', 'refunded');
CREATE TYPE payment_method AS ENUM (
  'razorpay_upi',
  'razorpay_card',
  'razorpay_netbanking',
  'razorpay_wallet',
  'cash',
  'bank_transfer'
);
CREATE TYPE payment_status AS ENUM (
  'pending',
  'authorized',
  'captured',
  'failed',
  'refunded',
  'partially_refunded'
);
CREATE TYPE notification_channel AS ENUM ('email', 'whatsapp', 'sms');
CREATE TYPE notification_status AS ENUM ('queued', 'sent', 'delivered', 'failed', 'skipped_no_consent');
CREATE TYPE data_request_type AS ENUM ('access', 'correction', 'erasure', 'consent_withdrawal', 'grievance');
CREATE TYPE data_request_status AS ENUM ('received', 'verifying_identity', 'in_progress', 'completed', 'rejected');

-- Generic updated_at trigger function
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- Helper validation for multilingual JSONB objects ({ "en": "...", "hi": "...", "bn": "..." })
CREATE OR REPLACE FUNCTION is_valid_i18n_text(val jsonb, require_en boolean DEFAULT true)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT
    jsonb_typeof(val) = 'object'
    AND (NOT require_en OR (val ? 'en' AND jsonb_typeof(val->'en') = 'string' AND length(btrim(val->>'en')) > 0))
    AND (NOT (val ? 'hi') OR jsonb_typeof(val->'hi') IN ('string', 'null'))
    AND (NOT (val ? 'bn') OR jsonb_typeof(val->'bn') IN ('string', 'null'));
$$;

-- Identity & role profiles (admin-created or admin-approved only; no open portal sign-up)
CREATE TABLE profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  full_name text NOT NULL CHECK (length(btrim(full_name)) >= 2),
  phone_e164 text UNIQUE CHECK (phone_e164 IS NULL OR phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  preferred_locale app_locale NOT NULL DEFAULT 'en',
  is_active boolean NOT NULL DEFAULT false,
  approved_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE teacher_profiles (
  profile_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  qualifications jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (is_valid_i18n_text(qualifications, false)),
  bio jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (is_valid_i18n_text(bio, false)),
  subjects text[] NOT NULL DEFAULT '{}',
  joined_on date,
  photo_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_teacher_profiles_updated_at
  BEFORE UPDATE ON teacher_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid UNIQUE REFERENCES profiles(id) ON DELETE SET NULL,
  admission_no text UNIQUE NOT NULL CHECK (length(btrim(admission_no)) >= 3),
  full_name text NOT NULL CHECK (length(btrim(full_name)) >= 2),
  dob date NOT NULL,
  current_class text NOT NULL,
  school_name text,
  board text,
  joined_on date NOT NULL DEFAULT CURRENT_DATE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_students_updated_at
  BEFORE UPDATE ON students
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE parents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid UNIQUE REFERENCES profiles(id) ON DELETE SET NULL,
  full_name text NOT NULL CHECK (length(btrim(full_name)) >= 2),
  phone_e164 text NOT NULL CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  email text,
  preferred_locale app_locale NOT NULL DEFAULT 'en',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_parents_updated_at
  BEFORE UPDATE ON parents
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE parent_student_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  relationship text NOT NULL CHECK (relationship IN ('mother', 'father', 'guardian')),
  is_primary boolean NOT NULL DEFAULT false,
  verified_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parent_id, student_id)
);

-- Verifiable consent records (DPDP Act Section 9 & Rule 10)
CREATE TABLE consent_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES parents(id) ON DELETE SET NULL,
  purpose consent_purpose NOT NULL,
  method consent_method NOT NULL,
  policy_version text NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  withdrawn_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  evidence_storage_path text,
  recorded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  notes text,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (withdrawn_at IS NULL OR withdrawn_at >= granted_at)
);

CREATE INDEX idx_consent_student_purpose_active
  ON consent_records (student_id, purpose)
  WHERE withdrawn_at IS NULL;

-- DPDP data access, correction, erasure, consent withdrawal, and grievance requests
CREATE TABLE data_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  requester_name text NOT NULL CHECK (length(btrim(requester_name)) >= 2),
  requester_contact text NOT NULL CHECK (length(btrim(requester_contact)) >= 5),
  student_id uuid REFERENCES students(id) ON DELETE SET NULL,
  request_type data_request_type NOT NULL,
  details text NOT NULL CHECK (length(btrim(details)) >= 10),
  status data_request_status NOT NULL DEFAULT 'received',
  due_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  resolved_at timestamptz,
  resolution_note text,
  handled_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_data_requests_updated_at
  BEFORE UPDATE ON data_requests
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Dynamic helper: treat anyone under 18 as a child (India DPDP Act s.2(f))
CREATE OR REPLACE FUNCTION is_student_minor(p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT dob > (CURRENT_DATE - interval '18 years')::date FROM students WHERE id = p_student_id),
    true
  );
$$;
