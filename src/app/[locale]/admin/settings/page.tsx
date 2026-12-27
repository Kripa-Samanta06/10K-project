import { AdminActionForm } from '@/components/AdminActionForm';
import { updateSiteSettingsAction } from '@/lib/admin-actions';
import { getSiteSettings } from '@/lib/data';

export default async function AdminSettingsPage() {
  const { data: s } = await getSiteSettings();

  return (
    <div className="space-y-6">
      <header className="border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl text-ink">Site Settings (NAP & Legal)</h1>
        <p className="text-sm text-ink-muted">
          Keep Name, Address, and Phone identical to your Google Business Profile.
        </p>
      </header>

      <AdminActionForm action={updateSiteSettingsAction} submitLabel="Save settings" resetOnSuccess={false}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input name="name_en" required defaultValue={s?.centre_name.en || ''} placeholder="Centre Name (English)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="name_hi" defaultValue={s?.centre_name.hi || ''} placeholder="Centre Name (Hindi)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="name_bn" defaultValue={s?.centre_name.bn || ''} placeholder="Centre Name (Bengali)" className="border border-ink px-3 py-2 text-sm bg-paper" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input name="tagline_en" defaultValue={s?.tagline_scope.en || ''} placeholder="What you teach & classes (EN)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="tagline_hi" defaultValue={s?.tagline_scope.hi || ''} placeholder="Scope (HI)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="tagline_bn" defaultValue={s?.tagline_scope.bn || ''} placeholder="Scope (BN)" className="border border-ink px-3 py-2 text-sm bg-paper" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input name="address_en" required defaultValue={s?.address_line.en || ''} placeholder="Street Address (EN)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="address_hi" defaultValue={s?.address_line.hi || ''} placeholder="Street Address (HI)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="address_bn" defaultValue={s?.address_line.bn || ''} placeholder="Street Address (BN)" className="border border-ink px-3 py-2 text-sm bg-paper" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input name="city_state" required defaultValue={s?.city_state || ''} placeholder="City, State" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="pincode" required defaultValue={s?.pincode || ''} placeholder="6-digit PIN" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="email" type="email" required defaultValue={s?.email || ''} placeholder="Public email" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="phone_e164" required defaultValue={s?.phone_e164 || ''} placeholder="Phone (+91...)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="whatsapp_e164" required defaultValue={s?.whatsapp_e164 || ''} placeholder="WhatsApp (+91...)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="receipt_prefix" defaultValue={s?.receipt_prefix || 'REC'} placeholder="Receipt prefix (e.g. REC)" className="border border-ink px-3 py-2 text-sm bg-paper" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input name="hours_en" defaultValue={s?.opening_hours.en || ''} placeholder="Opening hours (EN)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="hours_hi" defaultValue={s?.opening_hours.hi || ''} placeholder="Opening hours (HI)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="hours_bn" defaultValue={s?.opening_hours.bn || ''} placeholder="Opening hours (BN)" className="border border-ink px-3 py-2 text-sm bg-paper" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input name="map_embed_url" defaultValue={s?.map_embed_url || ''} placeholder="Google Maps embed URL (https://...)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="map_link_url" defaultValue={s?.map_link_url || ''} placeholder="Google Maps share URL (https://...)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="grievance_officer_name" defaultValue={s?.grievance_officer_name || ''} placeholder="DPDP Grievance Officer Name" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="grievance_officer_email" defaultValue={s?.grievance_officer_email || ''} placeholder="Grievance Officer Email" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="legal_entity_name" defaultValue={s?.legal_entity_name || ''} placeholder="Legal Entity Name" className="border border-ink px-3 py-2 text-sm bg-paper" />
          <input name="gstin" defaultValue={s?.gstin || ''} placeholder="GSTIN (optional)" className="border border-ink px-3 py-2 text-sm bg-paper" />
        </div>
      </AdminActionForm>
    </div>
  );
}
