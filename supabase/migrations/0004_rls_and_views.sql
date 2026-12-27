-- 0004_rls_and_views.sql
-- Deny-by-default Row Level Security on EVERY table, helper functions, consent-enforced public views, storage buckets.

-- Security-definer role helper functions
CREATE OR REPLACE FUNCTION current_user_role()
RETURNS app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM profiles WHERE id = auth.uid() AND is_active = true;
$$;

CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin' AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION is_teacher_of_batch(p_batch_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM batch_teachers bt
    JOIN profiles p ON p.id = bt.teacher_profile_id
    WHERE bt.batch_id = p_batch_id
      AND bt.teacher_profile_id = auth.uid()
      AND p.role = 'teacher'
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION is_student_self(p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM students s
    JOIN profiles p ON p.id = s.profile_id
    WHERE s.id = p_student_id
      AND s.profile_id = auth.uid()
      AND p.role = 'student'
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION is_parent_of_student(p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM parent_student_links psl
    JOIN parents pa ON pa.id = psl.parent_id
    JOIN profiles p ON p.id = pa.profile_id
    WHERE psl.student_id = p_student_id
      AND pa.profile_id = auth.uid()
      AND p.role = 'parent'
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION is_student_enrolled_in_batch(p_batch_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM enrollments e
    JOIN students s ON s.id = e.student_id
    JOIN profiles p ON p.id = s.profile_id
    WHERE e.batch_id = p_batch_id
      AND e.status = 'active'
      AND s.profile_id = auth.uid()
      AND p.role = 'student'
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION is_parent_of_batch_student(p_batch_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM enrollments e
    JOIN parent_student_links psl ON psl.student_id = e.student_id
    JOIN parents pa ON pa.id = psl.parent_id
    JOIN profiles p ON p.id = pa.profile_id
    WHERE e.batch_id = p_batch_id
      AND e.status = 'active'
      AND pa.profile_id = auth.uid()
      AND p.role = 'parent'
      AND p.is_active = true
  );
$$;

-- Enable RLS on EVERY single table (deny by default)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE parents ENABLE ROW LEVEL SECURITY;
ALTER TABLE parent_student_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE batch_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE batch_teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE faculty_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE results ENABLE ROW LEVEL SECURITY;
ALTER TABLE testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE enquiry_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE recorded_lectures ENABLE ROW LEVEL SECURITY;
ALTER TABLE tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_answer_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_installments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE receipt_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Public Catalog (Read published only; Admin full CRUD)
CREATE POLICY site_settings_public_read ON site_settings FOR SELECT USING (true);
CREATE POLICY site_settings_admin_all ON site_settings FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY courses_public_read ON courses FOR SELECT USING (is_published = true OR is_admin());
CREATE POLICY courses_admin_all ON courses FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY batches_public_read ON batches FOR SELECT USING (is_published = true OR is_admin() OR is_teacher_of_batch(id) OR is_student_enrolled_in_batch(id) OR is_parent_of_batch_student(id));
CREATE POLICY batches_admin_all ON batches FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY batch_schedules_read ON batch_schedules FOR SELECT USING (
  is_admin()
  OR is_teacher_of_batch(batch_id)
  OR is_student_enrolled_in_batch(batch_id)
  OR is_parent_of_batch_student(batch_id)
  OR EXISTS (SELECT 1 FROM batches b WHERE b.id = batch_id AND b.is_published = true)
);
CREATE POLICY batch_schedules_admin_all ON batch_schedules FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY batch_teachers_read ON batch_teachers FOR SELECT USING (is_admin() OR teacher_profile_id = auth.uid());
CREATE POLICY batch_teachers_admin_all ON batch_teachers FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY fee_structures_public_read ON fee_structures FOR SELECT USING (is_published = true OR is_admin());
CREATE POLICY fee_structures_admin_all ON fee_structures FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY faculty_members_public_read ON faculty_members FOR SELECT USING (is_published = true OR is_admin());
CREATE POLICY faculty_members_admin_all ON faculty_members FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY notices_read ON notices FOR SELECT USING (
  is_admin()
  OR (is_published = true AND scope = 'public' AND (expires_at IS NULL OR expires_at > now()))
  OR (is_published = true AND scope = 'portal_all' AND current_user_role() IS NOT NULL)
  OR (is_published = true AND scope = 'batch' AND (is_teacher_of_batch(batch_id) OR is_student_enrolled_in_batch(batch_id) OR is_parent_of_batch_student(batch_id)))
);
CREATE POLICY notices_admin_all ON notices FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- Results & testimonials base tables: admin-only direct access!
-- Public access is ONLY through consent-enforced views below.
CREATE POLICY results_admin_all ON results FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY testimonials_admin_all ON testimonials FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- Profiles & People
CREATE POLICY profiles_read_self_or_admin ON profiles FOR SELECT USING (id = auth.uid() OR is_admin());
CREATE POLICY profiles_admin_all ON profiles FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY teacher_profiles_read ON teacher_profiles FOR SELECT USING (profile_id = auth.uid() OR is_admin());
CREATE POLICY teacher_profiles_admin_all ON teacher_profiles FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY students_read ON students FOR SELECT USING (
  is_admin()
  OR is_student_self(id)
  OR is_parent_of_student(id)
  OR EXISTS (
    SELECT 1 FROM enrollments e
    WHERE e.student_id = students.id AND e.status = 'active' AND is_teacher_of_batch(e.batch_id)
  )
);
CREATE POLICY students_admin_all ON students FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY parents_read ON parents FOR SELECT USING (profile_id = auth.uid() OR is_admin());
CREATE POLICY parents_admin_all ON parents FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY parent_student_links_read ON parent_student_links FOR SELECT USING (
  is_admin()
  OR EXISTS (SELECT 1 FROM parents pa WHERE pa.id = parent_id AND pa.profile_id = auth.uid())
  OR is_student_self(student_id)
);
CREATE POLICY parent_student_links_admin_all ON parent_student_links FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- Consents & DPDP requests
CREATE POLICY consent_records_read ON consent_records FOR SELECT USING (
  is_admin() OR is_student_self(student_id) OR is_parent_of_student(student_id)
);
-- Parents can withdraw (set withdrawn_at/withdrawn_by) their linked child's consent immediately
CREATE POLICY consent_records_parent_withdraw ON consent_records FOR UPDATE
  USING (is_parent_of_student(student_id) AND withdrawn_at IS NULL)
  WITH CHECK (is_parent_of_student(student_id) AND withdrawn_at IS NOT NULL AND withdrawn_by = auth.uid());
CREATE POLICY consent_records_admin_all ON consent_records FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY data_requests_read ON data_requests FOR SELECT USING (
  is_admin() OR requester_profile_id = auth.uid() OR (student_id IS NOT NULL AND is_parent_of_student(student_id))
);
CREATE POLICY data_requests_admin_all ON data_requests FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- Enquiries (API uses service role after Turnstile + rate limit; Admin manages)
CREATE POLICY enquiries_admin_all ON enquiries FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY enquiry_notes_admin_all ON enquiry_notes FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- Rate limits & notification log: server service-role & admin read
CREATE POLICY rate_limits_admin_read ON rate_limits FOR SELECT USING (is_admin());
CREATE POLICY notification_log_admin_read ON notification_log FOR SELECT USING (is_admin());

-- Enrollments
CREATE POLICY enrollments_read ON enrollments FOR SELECT USING (
  is_admin() OR is_student_self(student_id) OR is_parent_of_student(student_id) OR is_teacher_of_batch(batch_id)
);
CREATE POLICY enrollments_admin_all ON enrollments FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- Attendance
CREATE POLICY attendance_sessions_read ON attendance_sessions FOR SELECT USING (
  is_admin() OR is_teacher_of_batch(batch_id) OR is_student_enrolled_in_batch(batch_id) OR is_parent_of_batch_student(batch_id)
);
CREATE POLICY attendance_sessions_teacher_write ON attendance_sessions FOR ALL
  USING (is_admin() OR is_teacher_of_batch(batch_id))
  WITH CHECK (is_admin() OR is_teacher_of_batch(batch_id));

CREATE POLICY attendance_records_read ON attendance_records FOR SELECT USING (
  is_admin()
  OR is_student_self(student_id)
  OR is_parent_of_student(student_id)
  OR EXISTS (SELECT 1 FROM attendance_sessions s WHERE s.id = session_id AND is_teacher_of_batch(s.batch_id))
);
CREATE POLICY attendance_records_teacher_write ON attendance_records FOR ALL
  USING (is_admin() OR EXISTS (SELECT 1 FROM attendance_sessions s WHERE s.id = session_id AND is_teacher_of_batch(s.batch_id)))
  WITH CHECK (is_admin() OR EXISTS (SELECT 1 FROM attendance_sessions s WHERE s.id = session_id AND is_teacher_of_batch(s.batch_id)));

-- Study Materials & Lectures
CREATE POLICY study_materials_read ON study_materials FOR SELECT USING (
  is_admin()
  OR is_teacher_of_batch(batch_id)
  OR (is_published = true AND (is_student_enrolled_in_batch(batch_id) OR is_parent_of_batch_student(batch_id)))
);
CREATE POLICY study_materials_teacher_write ON study_materials FOR ALL
  USING (is_admin() OR is_teacher_of_batch(batch_id))
  WITH CHECK (is_admin() OR is_teacher_of_batch(batch_id));

CREATE POLICY recorded_lectures_read ON recorded_lectures FOR SELECT USING (
  is_admin()
  OR (is_published = true AND is_free = true)
  OR (batch_id IS NOT NULL AND is_teacher_of_batch(batch_id))
  OR (is_published = true AND batch_id IS NOT NULL AND (is_student_enrolled_in_batch(batch_id) OR is_parent_of_batch_student(batch_id)))
);
CREATE POLICY recorded_lectures_teacher_write ON recorded_lectures FOR ALL
  USING (is_admin() OR (batch_id IS NOT NULL AND is_teacher_of_batch(batch_id)))
  WITH CHECK (is_admin() OR (batch_id IS NOT NULL AND is_teacher_of_batch(batch_id)));

-- Tests & STRICTLY LOCKED answer keys
CREATE POLICY tests_read ON tests FOR SELECT USING (
  is_admin()
  OR is_teacher_of_batch(batch_id)
  OR (status IN ('published', 'closed') AND (is_student_enrolled_in_batch(batch_id) OR is_parent_of_batch_student(batch_id)))
);
CREATE POLICY tests_teacher_write ON tests FOR ALL
  USING (is_admin() OR is_teacher_of_batch(batch_id))
  WITH CHECK (is_admin() OR is_teacher_of_batch(batch_id));

CREATE POLICY test_questions_read ON test_questions FOR SELECT USING (
  is_admin()
  OR EXISTS (SELECT 1 FROM tests t WHERE t.id = test_id AND is_teacher_of_batch(t.batch_id))
  OR EXISTS (SELECT 1 FROM tests t WHERE t.id = test_id AND t.status IN ('published', 'closed') AND is_student_enrolled_in_batch(t.batch_id))
);
CREATE POLICY test_questions_teacher_write ON test_questions FOR ALL
  USING (is_admin() OR EXISTS (SELECT 1 FROM tests t WHERE t.id = test_id AND is_teacher_of_batch(t.batch_id)))
  WITH CHECK (is_admin() OR EXISTS (SELECT 1 FROM tests t WHERE t.id = test_id AND is_teacher_of_batch(t.batch_id)));

-- ZERO access to test_answer_keys for students and parents!
CREATE POLICY test_answer_keys_staff_only ON test_answer_keys FOR ALL
  USING (is_admin() OR EXISTS (
    SELECT 1 FROM test_questions q JOIN tests t ON t.id = q.test_id
    WHERE q.id = question_id AND is_teacher_of_batch(t.batch_id)
  ))
  WITH CHECK (is_admin() OR EXISTS (
    SELECT 1 FROM test_questions q JOIN tests t ON t.id = q.test_id
    WHERE q.id = question_id AND is_teacher_of_batch(t.batch_id)
  ));

CREATE POLICY test_attempts_read ON test_attempts FOR SELECT USING (
  is_admin()
  OR is_student_self(student_id)
  OR (is_parent_of_student(student_id) AND status IN ('submitted', 'auto_submitted', 'graded'))
  OR EXISTS (SELECT 1 FROM tests t WHERE t.id = test_id AND is_teacher_of_batch(t.batch_id))
);
CREATE POLICY test_attempts_admin_all ON test_attempts FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY test_answers_read ON test_answers FOR SELECT USING (
  is_admin()
  OR EXISTS (SELECT 1 FROM test_attempts a WHERE a.id = attempt_id AND is_student_self(a.student_id))
  OR EXISTS (SELECT 1 FROM test_attempts a JOIN tests t ON t.id = a.test_id WHERE a.id = attempt_id AND is_teacher_of_batch(t.batch_id))
);
CREATE POLICY test_answers_student_save ON test_answers FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM test_attempts a
    WHERE a.id = attempt_id AND is_student_self(a.student_id) AND a.status = 'in_progress' AND now() <= a.server_deadline_at
  ));
CREATE POLICY test_answers_student_update ON test_answers FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM test_attempts a
    WHERE a.id = attempt_id AND is_student_self(a.student_id) AND a.status = 'in_progress' AND now() <= a.server_deadline_at
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM test_attempts a
    WHERE a.id = attempt_id AND is_student_self(a.student_id) AND a.status = 'in_progress' AND now() <= a.server_deadline_at
  ));

-- Fees, Payments, Receipts & Audit Logs (teachers explicitly DENIED)
CREATE POLICY fee_plans_read ON fee_plans FOR SELECT USING (is_admin() OR is_student_self(student_id) OR is_parent_of_student(student_id));
CREATE POLICY fee_plans_admin_all ON fee_plans FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY fee_installments_read ON fee_installments FOR SELECT USING (is_admin() OR is_student_self(student_id) OR is_parent_of_student(student_id));
CREATE POLICY fee_installments_admin_all ON fee_installments FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY payment_orders_read ON payment_orders FOR SELECT USING (is_admin() OR is_parent_of_student(student_id) OR is_student_self(student_id));
CREATE POLICY payment_orders_admin_all ON payment_orders FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY payments_read ON payments FOR SELECT USING (is_admin() OR is_student_self(student_id) OR is_parent_of_student(student_id));
CREATE POLICY payments_admin_all ON payments FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY payment_allocations_read ON payment_allocations FOR SELECT USING (
  is_admin() OR EXISTS (SELECT 1 FROM payments p WHERE p.id = payment_id AND (is_student_self(p.student_id) OR is_parent_of_student(p.student_id)))
);
CREATE POLICY payment_allocations_admin_all ON payment_allocations FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY refunds_read ON refunds FOR SELECT USING (
  is_admin() OR EXISTS (SELECT 1 FROM payments p WHERE p.id = payment_id AND (is_student_self(p.student_id) OR is_parent_of_student(p.student_id)))
);
CREATE POLICY refunds_admin_all ON refunds FOR ALL USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY webhook_events_admin_read ON webhook_events FOR SELECT USING (is_admin());
CREATE POLICY receipt_counters_admin_read ON receipt_counters FOR SELECT USING (is_admin());

CREATE POLICY receipts_read ON receipts FOR SELECT USING (is_admin() OR is_student_self(student_id) OR is_parent_of_student(student_id));
CREATE POLICY receipts_admin_insert ON receipts FOR INSERT WITH CHECK (is_admin());

CREATE POLICY fee_audit_logs_admin_read ON fee_audit_logs FOR SELECT USING (is_admin());
CREATE POLICY admin_audit_logs_admin_read ON admin_audit_logs FOR SELECT USING (is_admin());

-- Consent-enforced public views: withdrawing consent hides the row or photo immediately!
CREATE OR REPLACE VIEW public_results_v
WITH (security_invoker = false)
AS
SELECT
  r.id,
  r.exam_name,
  r.exam_year,
  r.score_label,
  r.rank_or_percentile,
  r.display_name,
  CASE
    WHEN r.consent_photo_id IS NOT NULL AND cp.withdrawn_at IS NULL THEN r.photo_path
    ELSE NULL
  END AS photo_path,
  r.created_at
FROM results r
JOIN consent_records cr ON cr.id = r.consent_result_id AND cr.withdrawn_at IS NULL
JOIN consent_records cn ON cn.id = r.consent_name_id AND cn.withdrawn_at IS NULL
LEFT JOIN consent_records cp ON cp.id = r.consent_photo_id
WHERE r.is_published = true;

GRANT SELECT ON public_results_v TO anon, authenticated;

CREATE OR REPLACE VIEW public_testimonials_v
WITH (security_invoker = false)
AS
SELECT
  t.id,
  t.quote,
  CASE
    WHEN t.consent_name_id IS NOT NULL AND cn.withdrawn_at IS NULL THEN t.author_label
    ELSE 'Parent / Student'
  END AS author_label,
  t.created_at
FROM testimonials t
JOIN consent_records ct ON ct.id = t.consent_testimonial_id AND ct.withdrawn_at IS NULL
LEFT JOIN consent_records cn ON cn.id = t.consent_name_id
WHERE t.is_published = true;

GRANT SELECT ON public_testimonials_v TO anon, authenticated;

-- Storage buckets (safe idempotent inserts for Supabase projects)
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('public-media', 'public-media', true),
  ('consent-forms', 'consent-forms', false),
  ('study-materials', 'study-materials', false),
  ('receipts', 'receipts', false),
  ('test-images', 'test-images', false)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS policies
CREATE POLICY public_media_read ON storage.objects FOR SELECT USING (bucket_id = 'public-media');
CREATE POLICY public_media_admin_write ON storage.objects FOR ALL USING (bucket_id = 'public-media' AND is_admin()) WITH CHECK (bucket_id = 'public-media' AND is_admin());
CREATE POLICY consent_forms_admin_only ON storage.objects FOR ALL USING (bucket_id = 'consent-forms' AND is_admin()) WITH CHECK (bucket_id = 'consent-forms' AND is_admin());
