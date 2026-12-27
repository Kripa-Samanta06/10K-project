-- 0005_phase3_live_doubts.sql
-- Phase 3 tables: Zoom / Google Meet live classes and moderated doubt forum with strict RLS.

CREATE TABLE live_classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  subject jsonb NOT NULL CHECK (is_valid_i18n_text(subject, true)),
  title jsonb NOT NULL CHECK (is_valid_i18n_text(title, true)),
  provider text NOT NULL CHECK (provider IN ('zoom', 'google_meet', 'other')),
  join_url text NOT NULL CHECK (join_url ~ '^https://'),
  embed_allowed boolean NOT NULL DEFAULT false,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  passcode_note text,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);

CREATE INDEX idx_live_classes_batch_starts ON live_classes (batch_id, starts_at);

CREATE TABLE doubt_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  author_profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  subject text NOT NULL CHECK (length(btrim(subject)) >= 2),
  title text NOT NULL CHECK (length(btrim(title)) >= 4 AND length(btrim(title)) <= 160),
  body text NOT NULL CHECK (length(btrim(body)) >= 10 AND length(btrim(body)) <= 2000),
  moderation_status text NOT NULL DEFAULT 'pending'
    CHECK (moderation_status IN ('pending', 'approved', 'hidden', 'resolved')),
  moderated_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  moderated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_doubt_threads_updated_at
  BEFORE UPDATE ON doubt_threads
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_doubt_threads_batch_status ON doubt_threads (batch_id, moderation_status, created_at DESC);

CREATE TABLE doubt_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES doubt_threads(id) ON DELETE CASCADE,
  author_profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(btrim(body)) >= 2 AND length(btrim(body)) <= 2000),
  is_official_answer boolean NOT NULL DEFAULT false,
  is_hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS on ALL Phase 3 tables
ALTER TABLE live_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE doubt_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE doubt_replies ENABLE ROW LEVEL SECURITY;

-- Live Classes RLS
CREATE POLICY live_classes_read ON live_classes FOR SELECT USING (
  is_admin()
  OR is_teacher_of_batch(batch_id)
  OR (is_published = true AND (is_student_enrolled_in_batch(batch_id) OR is_parent_of_batch_student(batch_id)))
);

CREATE POLICY live_classes_staff_write ON live_classes FOR ALL
  USING (is_admin() OR is_teacher_of_batch(batch_id))
  WITH CHECK (is_admin() OR is_teacher_of_batch(batch_id));

-- Doubt Threads RLS (students see approved/resolved in their batch OR their own pending thread)
CREATE POLICY doubt_threads_read ON doubt_threads FOR SELECT USING (
  is_admin()
  OR is_teacher_of_batch(batch_id)
  OR author_profile_id = auth.uid()
  OR (
    moderation_status IN ('approved', 'resolved')
    AND (is_student_enrolled_in_batch(batch_id) OR is_parent_of_batch_student(batch_id))
  )
);

CREATE POLICY doubt_threads_create ON doubt_threads FOR INSERT WITH CHECK (
  author_profile_id = auth.uid()
  AND (
    is_admin()
    OR is_teacher_of_batch(batch_id)
    OR is_student_enrolled_in_batch(batch_id)
  )
);

CREATE POLICY doubt_threads_moderate ON doubt_threads FOR UPDATE
  USING (is_admin() OR is_teacher_of_batch(batch_id))
  WITH CHECK (is_admin() OR is_teacher_of_batch(batch_id));

CREATE POLICY doubt_threads_admin_delete ON doubt_threads FOR DELETE USING (is_admin());

-- Doubt Replies RLS
CREATE POLICY doubt_replies_read ON doubt_replies FOR SELECT USING (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM doubt_threads t
    WHERE t.id = thread_id
      AND (
        is_teacher_of_batch(t.batch_id)
        OR (
          is_hidden = false
          AND t.moderation_status IN ('approved', 'resolved')
          AND (is_student_enrolled_in_batch(t.batch_id) OR is_parent_of_batch_student(t.batch_id))
        )
        OR (t.author_profile_id = auth.uid() AND is_hidden = false)
      )
  )
);

CREATE POLICY doubt_replies_create ON doubt_replies FOR INSERT WITH CHECK (
  author_profile_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM doubt_threads t
    WHERE t.id = thread_id
      AND (
        is_admin()
        OR is_teacher_of_batch(t.batch_id)
        OR (t.moderation_status IN ('approved', 'resolved') AND is_student_enrolled_in_batch(t.batch_id))
      )
  )
);

CREATE POLICY doubt_replies_moderate ON doubt_replies FOR UPDATE
  USING (
    is_admin()
    OR EXISTS (SELECT 1 FROM doubt_threads t WHERE t.id = thread_id AND is_teacher_of_batch(t.batch_id))
  )
  WITH CHECK (
    is_admin()
    OR EXISTS (SELECT 1 FROM doubt_threads t WHERE t.id = thread_id AND is_teacher_of_batch(t.batch_id))
  );
