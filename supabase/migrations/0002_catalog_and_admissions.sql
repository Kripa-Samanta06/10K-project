-- 0002_catalog_and_admissions.sql
-- Public website catalog, consent-linked results/testimonials, admissions enquiries, rate limits, notifications.

CREATE TABLE site_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  centre_name jsonb NOT NULL CHECK (is_valid_i18n_text(centre_name, true)),
  tagline_scope jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (is_valid_i18n_text(tagline_scope, false)),
  address_line jsonb NOT NULL CHECK (is_valid_i18n_text(address_line, true)),
  city_state text NOT NULL,
  pincode text NOT NULL,
  phone_e164 text NOT NULL,
  whatsapp_e164 text NOT NULL,
  email text NOT NULL,
  map_embed_url text,
  map_link_url text,
  geo_lat numeric(9,6),
  geo_lng numeric(9,6),
  opening_hours jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (is_valid_i18n_text(opening_hours, false)),
  grievance_officer_name text,
  grievance_officer_email text,
  legal_entity_name text,
  gstin text,
  receipt_prefix text NOT NULL DEFAULT 'REC',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON site_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL CHECK (slug ~ '^[a-z0-9-]+$'),
  title jsonb NOT NULL CHECK (is_valid_i18n_text(title, true)),
  summary jsonb NOT NULL CHECK (is_valid_i18n_text(summary, true)),
  description jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (is_valid_i18n_text(description, false)),
  target_classes text NOT NULL,
  exam_focus text NOT NULL,
  subjects text[] NOT NULL DEFAULT '{}',
  duration_label jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (is_valid_i18n_text(duration_label, false)),
  medium text[] NOT NULL DEFAULT ARRAY['English'],
  is_published boolean NOT NULL DEFAULT false,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_courses_updated_at
  BEFORE UPDATE ON courses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
  code text UNIQUE NOT NULL,
  name jsonb NOT NULL CHECK (is_valid_i18n_text(name, true)),
  start_date date NOT NULL,
  end_date date,
  mode text NOT NULL CHECK (mode IN ('offline', 'hybrid', 'online')),
  capacity int NOT NULL CHECK (capacity > 0),
  room_label text,
  fee_summary_paise bigint NOT NULL CHECK (fee_summary_paise >= 0),
  installment_available boolean NOT NULL DEFAULT false,
  is_open_for_admission boolean NOT NULL DEFAULT true,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE TRIGGER trg_batches_updated_at
  BEFORE UPDATE ON batches
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_batches_course_start ON batches (course_id, start_date);

CREATE TABLE batch_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time time NOT NULL,
  end_time time NOT NULL,
  subject jsonb NOT NULL CHECK (is_valid_i18n_text(subject, true)),
  teacher_profile_id uuid REFERENCES teacher_profiles(profile_id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_time > start_time)
);

CREATE TABLE batch_teachers (
  batch_id uuid NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  teacher_profile_id uuid NOT NULL REFERENCES teacher_profiles(profile_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (batch_id, teacher_profile_id)
);

CREATE TABLE enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  batch_id uuid NOT NULL REFERENCES batches(id) ON DELETE RESTRICT,
  enrolled_on date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'dropped', 'paused')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, batch_id)
);

CREATE TRIGGER trg_enrollments_updated_at
  BEFORE UPDATE ON enrollments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE fee_structures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid REFERENCES courses(id) ON DELETE SET NULL,
  batch_id uuid REFERENCES batches(id) ON DELETE SET NULL,
  label jsonb NOT NULL CHECK (is_valid_i18n_text(label, true)),
  tuition_paise bigint NOT NULL CHECK (tuition_paise >= 0),
  admission_paise bigint NOT NULL DEFAULT 0 CHECK (admission_paise >= 0),
  material_paise bigint NOT NULL DEFAULT 0 CHECK (material_paise >= 0),
  gst_rate_bps int NOT NULL DEFAULT 0 CHECK (gst_rate_bps BETWEEN 0 AND 2800),
  installment_schedule jsonb NOT NULL DEFAULT '[]'::jsonb,
  effective_from date NOT NULL DEFAULT CURRENT_DATE,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_fee_structures_updated_at
  BEFORE UPDATE ON fee_structures
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE faculty_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_profile_id uuid UNIQUE REFERENCES teacher_profiles(profile_id) ON DELETE SET NULL,
  name text NOT NULL CHECK (length(btrim(name)) >= 2),
  role_title jsonb NOT NULL CHECK (is_valid_i18n_text(role_title, true)),
  qualifications jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (is_valid_i18n_text(qualifications, false)),
  subjects text[] NOT NULL DEFAULT '{}',
  experience_note jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (is_valid_i18n_text(experience_note, false)),
  bio jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (is_valid_i18n_text(bio, false)),
  photo_path text,
  is_published boolean NOT NULL DEFAULT false,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_faculty_members_updated_at
  BEFORE UPDATE ON faculty_members
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title jsonb NOT NULL CHECK (is_valid_i18n_text(title, true)),
  body jsonb NOT NULL CHECK (is_valid_i18n_text(body, true)),
  scope text NOT NULL CHECK (scope IN ('public', 'portal_all', 'batch')),
  batch_id uuid REFERENCES batches(id) ON DELETE CASCADE,
  is_pinned boolean NOT NULL DEFAULT false,
  published_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((scope = 'batch' AND batch_id IS NOT NULL) OR (scope <> 'batch'))
);

CREATE TRIGGER trg_notices_updated_at
  BEFORE UPDATE ON notices
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Student results: strictly tied to consent records
CREATE TABLE results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES students(id) ON DELETE SET NULL,
  exam_name text NOT NULL,
  exam_year smallint NOT NULL CHECK (exam_year BETWEEN 2000 AND 2100),
  score_label text NOT NULL,
  rank_or_percentile text,
  display_name text NOT NULL,
  photo_path text,
  consent_name_id uuid NOT NULL REFERENCES consent_records(id) ON DELETE RESTRICT,
  consent_photo_id uuid REFERENCES consent_records(id) ON DELETE SET NULL,
  consent_result_id uuid NOT NULL REFERENCES consent_records(id) ON DELETE RESTRICT,
  verified_by uuid NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_results_updated_at
  BEFORE UPDATE ON results
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Testimonials: strictly tied to consent records
CREATE TABLE testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  quote jsonb NOT NULL CHECK (is_valid_i18n_text(quote, true)),
  author_label text NOT NULL,
  consent_testimonial_id uuid NOT NULL REFERENCES consent_records(id) ON DELETE RESTRICT,
  consent_name_id uuid REFERENCES consent_records(id) ON DELETE SET NULL,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_testimonials_updated_at
  BEFORE UPDATE ON testimonials
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Enquiries & demo class requests
CREATE TABLE enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_name text NOT NULL CHECK (length(btrim(student_name)) >= 2),
  parent_name text NOT NULL CHECK (length(btrim(parent_name)) >= 2),
  phone_e164 text NOT NULL CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  email text,
  student_class text NOT NULL,
  course_id uuid REFERENCES courses(id) ON DELETE SET NULL,
  batch_id uuid REFERENCES batches(id) ON DELETE SET NULL,
  request_type text NOT NULL CHECK (request_type IN ('enquiry', 'demo_class')),
  preferred_demo_slot text,
  message text,
  preferred_locale app_locale NOT NULL DEFAULT 'en',
  status enquiry_status NOT NULL DEFAULT 'new',
  callback_consent_at timestamptz NOT NULL DEFAULT now(),
  whatsapp_opt_in boolean NOT NULL DEFAULT false,
  source_page text NOT NULL DEFAULT 'enquire',
  assigned_to uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_enquiries_updated_at
  BEFORE UPDATE ON enquiries
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_enquiries_status_created ON enquiries (status, created_at DESC);

CREATE TABLE enquiry_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id uuid NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  author_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  note text NOT NULL CHECK (length(btrim(note)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Atomic Postgres rate-limit buckets (fallback when Redis is not configured)
CREATE TABLE rate_limits (
  bucket_key text PRIMARY KEY,
  hits int NOT NULL DEFAULT 1,
  window_reset_at timestamptz NOT NULL
);

CREATE OR REPLACE FUNCTION check_rate_limit(
  p_bucket_key text,
  p_max_hits int,
  p_window_seconds int
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hits int;
  v_reset timestamptz;
BEGIN
  SELECT hits, window_reset_at INTO v_hits, v_reset
  FROM rate_limits
  WHERE bucket_key = p_bucket_key
  FOR UPDATE;

  IF NOT FOUND OR v_reset <= now() THEN
    INSERT INTO rate_limits (bucket_key, hits, window_reset_at)
    VALUES (p_bucket_key, 1, now() + make_interval(secs => p_window_seconds))
    ON CONFLICT (bucket_key) DO UPDATE
      SET hits = 1,
          window_reset_at = now() + make_interval(secs => p_window_seconds);
    RETURN true;
  END IF;

  IF v_hits >= p_max_hits THEN
    RETURN false;
  END IF;

  UPDATE rate_limits SET hits = hits + 1 WHERE bucket_key = p_bucket_key;
  RETURN true;
END;
$$;

-- Notification delivery log (redacted recipient for privacy)
CREATE TABLE notification_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel notification_channel NOT NULL,
  template_key text NOT NULL,
  recipient_redacted text NOT NULL,
  related_table text,
  related_id uuid,
  provider_message_id text,
  status notification_status NOT NULL,
  error_message text,
  attempts int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
