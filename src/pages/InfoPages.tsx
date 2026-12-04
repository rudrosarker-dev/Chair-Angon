import React, { useState } from 'react';
import { Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { RichTextView } from '../components/RichTextView';
import { SeoHead } from '../components/SeoHead';
import { Link } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';

export function BuiltInPolicyPage({
  pageKey,
}: {
  pageKey: 'about' | 'privacy' | 'terms' | 'deliveryReturn';
}) {
  const { state } = useCms();
  const { builtInPages, settings } = state;

  const map = {
    about: {
      title: builtInPages.aboutTitle,
      body: builtInPages.aboutBodyHtml,
      path: '/about',
    },
    privacy: {
      title: builtInPages.privacyTitle,
      body: builtInPages.privacyBodyHtml,
      path: '/privacy-policy',
    },
    terms: {
      title: builtInPages.termsTitle,
      body: builtInPages.termsBodyHtml,
      path: '/terms',
    },
    deliveryReturn: {
      title: builtInPages.deliveryReturnTitle,
      body: builtInPages.deliveryReturnBodyHtml,
      path: '/delivery-return-policy',
    },
  }[pageKey];

  return (
    <main className="pt-20 lg:pt-24 pb-16">
      <SeoHead
        title={`${map.title} | ${settings.brandName}`}
        description={`${map.title} — ${settings.brandName}, ${settings.address}.`}
        canonicalPath={map.path}
      />
      <article className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-10 space-y-6">
          <div className="pb-4 border-b border-[#E5E7EB]">
            <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#E05A2B] mb-1.5">
              {settings.brandName}
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#111111]">{map.title}</h1>
          </div>
          <RichTextView html={map.body} className="text-sm sm:text-base text-[#555B66] leading-relaxed" />
          <div className="pt-4 border-t border-[#E5E7EB] text-xs text-[#555B66]">
            Showroom Address: <b className="text-[#111111]">{settings.address}</b> · Hotline:{' '}
            <b className="text-[#111111]">{settings.phone}</b>
          </div>
        </div>
      </article>
    </main>
  );
}

export function ContactPage() {
  const { state, submitContactMessage } = useCms();
  const { settings, builtInPages } = state;

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !message.trim()) return;
    submitContactMessage({ name, phone, email, message });
    setName('');
    setPhone('');
    setEmail('');
    setMessage('');
    setSent(true);
  };

  return (
    <main className="pt-20 lg:pt-24 pb-16">
      <SeoHead
        title={`${builtInPages.contactTitle} | ${settings.brandName}`}
        description={`Contact ${settings.brandName} at ${settings.address}, Phone: ${settings.phone}, Email: ${settings.email}.`}
        canonicalPath="/contact"
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#E05A2B] mb-1.5">
            SHOWROOM &amp; SUPPORT
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#111111]">
            {builtInPages.contactTitle}
          </h1>
          <RichTextView
            html={builtInPages.contactIntroHtml}
            className="text-sm sm:text-base text-[#555B66] mt-2 leading-relaxed"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Contact Details */}
          <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-[#111111]">Direct Contact Details</h2>
            <ul className="space-y-4 text-sm text-[#555B66]">
              <li className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#E05A2B] shrink-0 mt-1" />
                <div>
                  <p className="font-semibold text-[#111111]">Showroom &amp; Workshop</p>
                  <p>{settings.address}</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#E05A2B] shrink-0 mt-1" />
                <div>
                  <p className="font-semibold text-[#111111]">Phone &amp; WhatsApp</p>
                  <a href={`tel:${settings.phone.replace(/\s+/g, '')}`} className="font-mono-tabular hover:text-[#111111]">
                    {settings.phone}
                  </a>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#E05A2B] shrink-0 mt-1" />
                <div>
                  <p className="font-semibold text-[#111111]">Email</p>
                  <a href={`mailto:${settings.email}`} className="hover:text-[#111111]">
                    {settings.email}
                  </a>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-[#E05A2B] shrink-0 mt-1" />
                <div>
                  <p className="font-semibold text-[#111111]">Hours</p>
                  <p>Saturday – Thursday: 10:00 AM – 8:30 PM</p>
                </div>
              </li>
            </ul>
          </div>

          {/* Inquiry Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 space-y-4"
          >
            <h2 className="text-base font-semibold text-[#111111]">Send an Inquiry</h2>
            {sent && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm">
                ধন্যবাদ! আপনার বার্তাটি আমাদের ইনবক্সে জমা হয়েছে।
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ct-name" className="block text-xs font-semibold text-[#111111] mb-1.5">
                  Your Name *
                </label>
                <input
                  id="ct-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA]/50 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label htmlFor="ct-phone" className="block text-xs font-semibold text-[#111111] mb-1.5">
                  Mobile Number *
                </label>
                <input
                  id="ct-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA]/50 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
                />
              </div>
            </div>
            <div>
              <label htmlFor="ct-email" className="block text-xs font-semibold text-[#111111] mb-1.5">
                Email (Optional)
              </label>
              <input
                id="ct-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA]/50 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
              />
            </div>
            <div>
              <label htmlFor="ct-msg" className="block text-xs font-semibold text-[#111111] mb-1.5">
                Message *
              </label>
              <textarea
                id="ct-msg"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="আপনার পছন্দের চেয়ার, বাল্ক অর্ডার বা কাস্টমাইজেশন সম্পর্কে লিখুন..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA]/50 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#111111] text-white text-sm font-semibold rounded-xl hover:bg-[#E05A2B] transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Send Message</span>
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}

export function CustomCmsPage({ slug }: { slug: string }) {
  const { state } = useCms();
  const page = state.customPages.find((p) => p.slug === slug && p.isPublished);

  if (!page) {
    return (
      <main className="pt-28 pb-20 px-4 text-center max-w-lg mx-auto">
        <h1 className="text-2xl font-semibold text-[#111111]">Page Not Found</h1>
        <Link
          to="/"
          className="inline-block mt-4 px-6 py-2.5 bg-[#111111] text-white text-sm font-medium rounded-xl"
        >
          Return Home
        </Link>
      </main>
    );
  }

  return (
    <main className="pt-20 lg:pt-24 pb-16">
      <SeoHead
        title={`${page.title} | ${state.settings.brandName}`}
        description={page.metaDescription || page.title}
        canonicalPath={`/p/${page.slug}`}
      />
      <article className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-10 space-y-6">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#111111] pb-4 border-b border-[#E5E7EB]">
            {page.title}
          </h1>
          <RichTextView html={page.bodyHtml} className="text-sm sm:text-base text-[#555B66] leading-relaxed" />
        </div>
      </article>
    </main>
  );
}
