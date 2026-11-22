import type { DocSettings, Lang } from './state/types'
import { defaultSettings } from './state/types'

export interface Template {
  id: string
  cat: Lang
  key: string           // i18n key for the name
  lang: Lang
  settings?: Partial<DocSettings>
  accent: string
  html: string
}

const today = (l: string) => new Date().toLocaleDateString(l, { year: 'numeric', month: 'long', day: 'numeric' })

export const TEMPLATES: Template[] = [
  { id: 'blank', cat: 'en', key: 'tpl.blank', lang: 'en', accent: '#2563eb', html: '<p></p>' },
  {
    id: 'letterEn', cat: 'en', key: 'tpl.letterEn', lang: 'en', accent: '#1d4fa3',
    settings: { header: { text: 'Northwind Studio · 14 Harbor Street, Boston, MA 02110', align: 'right' }, pageNumbers: { position: 'none', align: 'center', format: 'n' } },
    html: `<p data-style="nospacing">${today('en-US')}</p><p></p>
<p data-style="nospacing">Ms. Jordan Ellis</p><p data-style="nospacing">Director of Operations</p><p data-style="nospacing">Bluewater Logistics</p><p data-style="nospacing">220 Commerce Way, Portland, OR 97204</p><p></p>
<p>Dear Ms. Ellis,</p>
<p>Thank you for meeting with our team last week. As discussed, we are pleased to confirm our proposal to redesign Bluewater's customer portal, with delivery planned in three phases over the coming quarter.</p>
<p>Enclosed you will find the project scope, timeline and budget summary. We would welcome the opportunity to answer any questions you may have.</p>
<p>Sincerely,</p><p></p><p data-style="nospacing"><strong>Alex Morgan</strong></p><p data-style="nospacing">Managing Partner, Northwind Studio</p>`,
  },
  {
    id: 'letterHe', cat: 'he', key: 'tpl.letterHe', lang: 'he', accent: '#1e3a8a',
    settings: { header: { text: 'חברת אופק טכנולוגיות בע"מ · רחוב הרצל 25, תל אביב', align: 'center' } },
    html: `<p data-style="nospacing" style="text-align:left">${today('he-IL')}</p><p></p>
<p data-style="nospacing">לכבוד</p><p data-style="nospacing">מר דניאל לוי</p><p data-style="nospacing">מנהל רכש, חברת גלים בע"מ</p><p></p>
<p style="text-align:center"><strong><u>הנדון: הצעת מחיר לשירותי פיתוח תוכנה</u></strong></p>
<p>שלום רב,</p>
<p>בהמשך לפגישתנו מיום ראשון, אנו שמחים להגיש את הצעתנו לפיתוח מערכת ניהול הלקוחות. ההצעה כוללת אפיון, פיתוח, הטמעה ותמיכה למשך 12 חודשים, בעלות כוללת של 85,000 ₪ (לא כולל מע"מ).</p>
<p>הפרויקט ישולב עם מערכת ה-CRM הקיימת שלכם (Salesforce) ויתמוך בממשק בעברית ובאנגלית.</p>
<p>נשמח לעמוד לרשותכם לכל שאלה.</p>
<p>בברכה,</p><p></p><p data-style="nospacing"><strong>רונית כהן</strong></p><p data-style="nospacing">סמנכ"לית שיווק</p>`,
  },
  {
    id: 'letterAr', cat: 'ar', key: 'tpl.letterAr', lang: 'ar', accent: '#14532d',
    settings: { header: { text: 'شركة الأفق للحلول الرقمية · شارع الملك فيصل، عمّان', align: 'center' } },
    html: `<p data-style="nospacing" style="text-align:left">${today('ar-u-nu-latn')}</p><p></p>
<p data-style="nospacing">السيد/ أحمد الخطيب المحترم</p><p data-style="nospacing">مدير المشتريات، مجموعة النور التجارية</p><p></p>
<p style="text-align:center"><strong>الموضوع: عرض سعر لخدمات تطوير البرمجيات</strong></p>
<p>تحية طيبة وبعد،</p>
<p>إشارةً إلى اجتماعنا يوم الأحد الماضي، يسرّنا أن نقدّم لكم عرضنا لتطوير نظام إدارة العملاء. يشمل العرض التحليل والتطوير والتركيب والدعم الفني لمدة 12 شهرًا، بتكلفة إجمالية قدرها 24,000 دينار أردني.</p>
<p>سيتكامل النظام مع منصة CRM الحالية لديكم، ويدعم الواجهتين العربية والإنجليزية.</p>
<p>وتفضلوا بقبول فائق الاحترام والتقدير،</p><p></p><p data-style="nospacing"><strong>ليلى منصور</strong></p><p data-style="nospacing">مديرة المبيعات</p>`,
  },
  {
    id: 'resume', cat: 'en', key: 'tpl.resume', lang: 'en', accent: '#0f766e',
    settings: { themeId: 'modern', bodyFont: 'Inter', headingFont: 'Inter', headingColor: '#0f766e', margins: { top: 15, right: 18, bottom: 15, left: 18 }, pageNumbers: { position: 'none', align: 'center', format: 'n' }, fontSize: 10.5 },
    html: `<p data-style="title">Sam Rivera</p><p data-style="subtitle">Product Designer · sam.rivera@example.com · +1 555 0134 · Seattle, WA</p>
<h2 data-border="bottom" class="lw-border-bottom">Profile</h2><p>Product designer with 7 years of experience shipping accessible, multilingual interfaces for SaaS and fintech products.</p>
<h2>Experience</h2><h3>Senior Product Designer — Lumen Pay</h3><p data-style="nospacing"><em>2021 – Present</em></p><ul><li><p>Led redesign of the onboarding flow, lifting activation by 18%.</p></li><li><p>Built the RTL-ready design system used across 6 product teams.</p></li></ul>
<h3>Product Designer — Harbor Analytics</h3><p data-style="nospacing"><em>2018 – 2021</em></p><ul><li><p>Designed dashboards for 40k weekly users.</p></li></ul>
<h2>Education</h2><p><strong>B.Des. Interaction Design</strong>, University of Washington, 2017</p>
<h2>Skills</h2><p>Figma · Prototyping · Usability research · Design systems · HTML/CSS · Arabic &amp; Hebrew localization</p>`,
  },
  {
    id: 'minutes', cat: 'en', key: 'tpl.minutes', lang: 'en', accent: '#6d28d9',
    html: `<h1>Meeting Minutes</h1><p><strong>Date:</strong> ${today('en-US')} &nbsp; <strong>Time:</strong> 10:00–11:00 &nbsp; <strong>Location:</strong> Room 3B / Video call</p>
<p><strong>Attendees:</strong> Priya Shah (chair), Tom Becker, Lina Haddad, Noam Peretz</p>
<h2>Agenda</h2><ol><li><p>Review of last quarter</p></li><li><p>Launch plan for the Hebrew and Arabic editions</p></li><li><p>Any other business</p></li></ol>
<h2>Decisions</h2><ul><li><p>The localized editions ship on the 1st of next month.</p></li></ul>
<h2>Action items</h2><table><tbody><tr><th><p>Action</p></th><th><p>Owner</p></th><th><p>Due</p></th></tr><tr><td><p>Finalize translations</p></td><td><p>Lina</p></td><td><p>Friday</p></td></tr><tr><td><p>QA on RTL layouts</p></td><td><p>Noam</p></td><td><p>Next Tuesday</p></td></tr></tbody></table>`,
  },
  {
    id: 'report', cat: 'en', key: 'tpl.report', lang: 'en', accent: '#7c2d12',
    settings: { themeId: 'academic', bodyFont: 'Merriweather', headingFont: 'Merriweather', headingColor: '#7c2d12', header: { text: '{TITLE}', align: 'right' }, pageNumbers: { position: 'footer', align: 'center', format: 'n-of-N' }, differentFirstPage: true },
    html: `<p data-style="title">Annual Report 2026</p><p data-style="subtitle">Prepared for the Board of Directors</p><div data-type="page-break"></div>
<h1>Executive Summary</h1><p>This report summarizes performance, key initiatives and the outlook for the coming year.</p>
<h1>Financial Overview</h1><h2>Revenue</h2><p>Revenue grew steadily across all regions.</p><h2>Expenses</h2><p>Operating costs were held flat year over year.</p>
<h1>Outlook</h1><p>We expect continued growth driven by new markets.</p>`,
  },
  {
    id: 'proposal', cat: 'en', key: 'tpl.proposal', lang: 'en', accent: '#b45309',
    html: `<p data-style="title">Project Proposal</p><p data-style="subtitle">Community Reading Program</p>
<h1>Background</h1><p>Describe the problem and why it matters.</p><h1>Objectives</h1><ol><li><p>Objective one</p></li><li><p>Objective two</p></li></ol>
<h1>Timeline</h1><table><tbody><tr><th><p>Phase</p></th><th><p>Dates</p></th><th><p>Deliverable</p></th></tr><tr><td><p>Planning</p></td><td><p>Jan–Feb</p></td><td><p>Plan approved</p></td></tr><tr><td><p>Delivery</p></td><td><p>Mar–Jun</p></td><td><p>Program running</p></td></tr></tbody></table>
<h1>Budget</h1><p>Total requested: $12,500.</p>`,
  },
  {
    id: 'worksheet', cat: 'en', key: 'tpl.worksheet', lang: 'en', accent: '#0e7490',
    settings: { header: { text: 'Name: ____________________   Class: ________   Date: __________', align: 'left' } },
    html: `<h1 style="text-align:center">Fractions Practice</h1><p style="text-align:center"><em>Grade 5 · Mathematics</em></p>
<h2>Part A — Simplify</h2><ol><li><p>6/8 = ______</p></li><li><p>10/15 = ______</p></li><li><p>12/16 = ______</p></li></ol>
<h2>Part B — Word problems</h2><ol><li><p>Maya ate 2/8 of a pizza and Leo ate 3/8. How much did they eat together?</p></li><li><p>A ribbon is 3/4 m long. Half of it is cut off. How long is the piece that remains?</p></li></ol>`,
  },
  {
    id: 'invoice', cat: 'en', key: 'tpl.invoice', lang: 'en', accent: '#1f2937',
    settings: { pageNumbers: { position: 'none', align: 'center', format: 'n' } },
    html: `<p data-style="title">INVOICE</p><p data-style="nospacing"><strong>Invoice #</strong> 2026-0142 &nbsp;·&nbsp; <strong>Date:</strong> ${today('en-US')}</p><p></p>
<p data-style="nospacing"><strong>Bill to:</strong> Bluewater Logistics, 220 Commerce Way, Portland, OR</p><p></p>
<table data-style="blue"><tbody><tr><th><p>Description</p></th><th><p>Qty</p></th><th><p>Unit price</p></th><th><p>Total</p></th></tr><tr><td><p>UX research</p></td><td><p>10 h</p></td><td><p>$120</p></td><td><p>$1,200</p></td></tr><tr><td><p>Interface design</p></td><td><p>24 h</p></td><td><p>$110</p></td><td><p>$2,640</p></td></tr><tr><td><p></p></td><td><p></p></td><td><p><strong>Total</strong></p></td><td><p><strong>$3,840</strong></p></td></tr></tbody></table>
<p>Payment due within 30 days. Thank you for your business.</p>`,
  },
  {
    id: 'lessonHe', cat: 'he', key: 'tpl.lessonHe', lang: 'he', accent: '#0e7490',
    settings: { themeId: 'heebo', bodyFont: 'Assistant', headingFont: 'Heebo', headingColor: '#0e7490' },
    html: `<h1>מערך שיעור: מחזור המים בטבע</h1><p><strong>שכבה:</strong> כיתה ד׳ &nbsp; <strong>משך:</strong> 45 דקות &nbsp; <strong>מורה:</strong> נועה ברק</p>
<h2>מטרות השיעור</h2><ul><li><p>התלמידים יתארו את שלבי מחזור המים: אידוי, עיבוי, משקעים ונגר.</p></li><li><p>התלמידים יסבירו את תפקיד השמש במחזור המים.</p></li></ul>
<h2>מהלך השיעור</h2><table><tbody><tr><th><p>שלב</p></th><th><p>זמן</p></th><th><p>פעילות</p></th></tr><tr><td><p>פתיחה</p></td><td><p>5 דק׳</p></td><td><p>שאלה מעוררת: לאן נעלמת השלולית?</p></td></tr><tr><td><p>הקניה</p></td><td><p>20 דק׳</p></td><td><p>הדגמה עם קומקום וצלחת קרה</p></td></tr><tr><td><p>תרגול</p></td><td><p>15 דק׳</p></td><td><p>עבודה בזוגות על דף עבודה</p></td></tr><tr><td><p>סיכום</p></td><td><p>5 דק׳</p></td><td><p>שרטוט המחזור על הלוח</p></td></tr></tbody></table>
<h2>הערכה</h2><p>כרטיס יציאה: כל תלמיד כותב שלב אחד במחזור ומסביר אותו במשפט.</p>`,
  },
  {
    id: 'examAr', cat: 'ar', key: 'tpl.examAr', lang: 'ar', accent: '#7f1d1d',
    settings: { themeId: 'amiri', bodyFont: 'Amiri', headingFont: 'Cairo', headingColor: '#7f1d1d', header: { text: 'الاسم: ____________   الصف: ______   التاريخ: ________', align: 'right' } },
    html: `<h1 style="text-align:center">امتحان مادة العلوم — الفصل الأول</h1><p style="text-align:center">المدة: 60 دقيقة · العلامة الكاملة: 40</p>
<h2>السؤال الأول: اختر الإجابة الصحيحة (10 علامات)</h2><ol><li><p>أكبر كوكب في المجموعة الشمسية هو: (أ) المريخ (ب) المشتري (ج) الأرض</p></li><li><p>يتكوّن جزيء الماء من: (أ) ذرتي هيدروجين وذرة أكسجين (ب) ذرة هيدروجين واحدة (ج) ذرتي أكسجين</p></li></ol>
<h2>السؤال الثاني: أكمل الفراغ (10 علامات)</h2><ol><li><p>تتحوّل المادة من الحالة السائلة إلى الغازية بعملية ____________.</p></li><li><p>وحدة قياس القوة هي ____________ (N).</p></li></ol>
<h2>السؤال الثالث: أجب بإيجاز (20 علامة)</h2><p>اشرح أهمية عملية البناء الضوئي للكائنات الحية.</p><p>__________________________________________________</p>`,
  },
]

export function templateSettings(t: Template): DocSettings {
  const dir = t.lang === 'en' ? 'ltr' : 'rtl'
  return { ...defaultSettings(dir, t.lang), ...(t.settings || {}) }
}
