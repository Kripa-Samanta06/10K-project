-- TESTING ONLY — DO NOT USE INVENTED CLAIMS IN PRODUCTION!
-- Contains strictly bracketed [TBD] placeholder rows so you can test the UI and RLS locally.
-- Replace every [TBD] value via Admin -> Settings / Courses / Batches / Faculty / Fees.

INSERT INTO site_settings (
  id,
  centre_name,
  tagline_scope,
  address_line,
  city_state,
  pincode,
  phone_e164,
  whatsapp_e164,
  email,
  opening_hours,
  grievance_officer_name,
  grievance_officer_email,
  legal_entity_name,
  receipt_prefix
) VALUES (
  1,
  '{"en":"[Coaching Centre Name]","hi":"[कोचिंग सेंटर का नाम]","bn":"[কোচিং সেন্টারের নাম]"}'::jsonb,
  '{"en":"[Subjects / Exams] coaching for [Classes]","hi":"[कक्षाएँ] के लिए [विषय / परीक्षा] कोचिंग","bn":"[শ্রেণিসমূহ]-এর জন্য [বিষয় / পরীক্ষা] কোচিং"}'::jsonb,
  '{"en":"[Street Address, Locality]","hi":"[सड़क का पता, क्षेत्र]","bn":"[রাস্তার ঠিকানা, এলাকা]"}'::jsonb,
  '[City, State]',
  '000000',
  '+910000000000',
  '+910000000000',
  'contact@example.invalid',
  '{"en":"[Opening Hours — e.g. Mon–Sat, 7:30 AM – 8:00 PM]","hi":"[खुलने का समय — उदाहरण: सोम–शनि]","bn":"[খোলার সময় — যেমন: সোম–শনি]"}'::jsonb,
  '[Grievance Officer Name TBD]',
  'grievance@example.invalid',
  '[Legal Entity Name TBD]',
  'REC'
) ON CONFLICT (id) DO NOTHING;

-- Sample Courses (marked TBD, safe for local layout verification)
INSERT INTO courses (slug, title, summary, description, target_classes, exam_focus, subjects, duration_label, medium, is_published, sort_order)
VALUES
  (
    'course-sample-1',
    '{"en":"[Course 1 Title TBD]","hi":"[कोर्स 1 शीर्षक तय होगा]","bn":"[কোর্স ১ শিরোনাম নির্ধারিত হয়নি]"}'::jsonb,
    '{"en":"[Replace with verified syllabus summary for this course in Admin.]","hi":"[एडमिन पैनल में इस कोर्स का सत्यापित विवरण जोड़ें।]","bn":"[অ্যাডমিন প্যানেলে এই কোর্সের যাচাইকৃত বিবরণ যোগ করুন।]"}'::jsonb,
    '{"en":"[Full course description pending. Edit in Admin → Courses.]","hi":"[पूरा विवरण बाकी है।]","bn":"[সম্পূর্ণ বিবরণ বাকি আছে।]"}'::jsonb,
    '[Classes TBD]',
    '[Board / Exam TBD]',
    ARRAY['[Subject 1]', '[Subject 2]'],
    '{"en":"[Duration TBD]","hi":"[अवधि तय होगी]","bn":"[মেয়াদ নির্ধারিত হয়নি]"}'::jsonb,
    ARRAY['English', 'Hindi', 'Bengali'],
    true,
    1
  ),
  (
    'course-sample-2',
    '{"en":"[Course 2 Title TBD]","hi":"[कोर्स 2 शीर्षक तय होगा]","bn":"[কোর্স ২ শিরোনাম নির্ধারিত হয়নি]"}'::jsonb,
    '{"en":"[Replace with verified syllabus summary for this course in Admin.]","hi":"[एडमिन पैनल में इस कोर्स का सत्यापित विवरण जोड़ें।]","bn":"[অ্যাডমিন প্যানেলে এই কোর্সের যাচাইকৃত বিবরণ যোগ করুন।]"}'::jsonb,
    '{"en":"[Full course description pending. Edit in Admin → Courses.]","hi":"[पूरा विवरण बाकी है।]","bn":"[সম্পূর্ণ বিবরণ বাকি আছে।]"}'::jsonb,
    '[Classes TBD]',
    '[Board / Exam TBD]',
    ARRAY['[Subject 3]'],
    '{"en":"[Duration TBD]","hi":"[अवधि तय होगी]","bn":"[মেয়াদ নির্ধারিত হয়নি]"}'::jsonb,
    ARRAY['English', 'Bengali'],
    true,
    2
  )
ON CONFLICT (slug) DO NOTHING;

-- Deliberately ZERO seeded results, ZERO testimonials, ZERO invented faculty statistics.
