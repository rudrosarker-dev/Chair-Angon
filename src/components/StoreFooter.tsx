import { Mail, MapPin, Phone } from 'lucide-react';
import { Link } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import { sanitizeUrl } from '../utils/security';
import { BrandLogo } from './BrandLogo';

export function StoreFooter() {
  const { state } = useCms();
  const { settings } = state;

  const companyLinks = state.navigation
    .filter((n) => n.location === 'footer_company' && n.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const supportLinks = state.navigation
    .filter((n) => n.location === 'footer_support' && n.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const linkedPaths = new Set(
    state.navigation.filter((n) => n.isVisible).map((n) => n.href.trim())
  );
  const publishedCustomPages = state.customPages.filter(
    (p) => p.isPublished && p.showInAutoFooter !== false && !linkedPaths.has(`/p/${p.slug}`)
  );

  const socialLinks = [
    { label: 'Facebook', href: settings.facebookUrl },
    { label: 'Instagram', href: settings.instagramUrl },
    { label: 'YouTube', href: settings.youtubeUrl },
  ].filter((item) => item.href.trim().length > 0);

  return (
    <footer className="bg-white border-t border-[#E5E7EB] text-[#111111] mt-10 sm:mt-16">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-7 sm:py-12 lg:py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10 lg:gap-12">
          {/* Column 1: Compact Brand & Essential Contact */}
          <div className="md:col-span-5 space-y-2.5 sm:space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <Link to="/" className="inline-block">
                <BrandLogo brandName={settings.brandName} compact />
              </Link>
              {socialLinks.length > 0 && (
                <div className="flex md:hidden items-center gap-2.5 text-xs font-medium text-[#555B66]">
                  {socialLinks.map((social, idx) => (
                    <span key={social.label} className="inline-flex items-center gap-2.5">
                      {idx > 0 && <span className="text-[#E5E7EB]" aria-hidden="true">·</span>}
                      <a
                        href={sanitizeUrl(social.href)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#111111] transition-colors"
                      >
                        {social.label}
                      </a>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <p className="text-xs sm:text-sm text-[#555B66] leading-relaxed max-w-sm">
              {settings.footerTagline || 'Free Home Delivery • Inspect & Pay on Delivery'}
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-[#555B66] pt-0.5">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" />
                <span>{settings.address}</span>
              </span>
              <a
                href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 hover:text-[#111111] transition-colors font-mono-tabular"
              >
                <Phone className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" />
                <span>{settings.phone}</span>
              </a>
              <a
                href={`mailto:${settings.email}`}
                className="hidden sm:inline-flex items-center gap-1.5 hover:text-[#111111] transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[#E05A2B] shrink-0" />
                <span>{settings.email}</span>
              </a>
            </div>
          </div>

          {/* Columns 2 & 3: Side-by-Side 2-Col Grid on Mobile so Footer stays ultra-compact */}
          <div className="md:col-span-7 lg:col-span-6 lg:col-start-7 grid grid-cols-2 gap-6 sm:gap-8 pt-4 md:pt-0 border-t md:border-t-0 border-[#E5E7EB]/70">
            {/* COMPANY */}
            <div>
              <h3 className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#111111] mb-2.5 sm:mb-3.5">
                Company
              </h3>
              <ul className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-[#555B66]">
                {companyLinks.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={sanitizeUrl(item.href)}
                      className={`hover:text-[#111111] transition-colors ${
                        item.style?.bold ? 'font-semibold' : ''
                      } ${item.style?.italic ? 'italic' : ''}`}
                      style={item.style?.color ? { color: item.style.color } : undefined}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
                {publishedCustomPages.map((page) => (
                  <li key={page.id}>
                    <Link to={`/p/${page.slug}`} className="hover:text-[#111111] transition-colors">
                      {page.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* SUPPORT */}
            <div>
              <h3 className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#111111] mb-2.5 sm:mb-3.5">
                Support
              </h3>
              <ul className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-[#555B66]">
                {supportLinks.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={sanitizeUrl(item.href)}
                      className={`hover:text-[#111111] transition-colors ${
                        item.style?.bold ? 'font-semibold' : ''
                      } ${item.style?.italic ? 'italic' : ''}`}
                      style={item.style?.color ? { color: item.style.color } : undefined}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>

              {socialLinks.length > 0 && (
                <div className="hidden md:flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium text-[#555B66] mt-4 pt-3.5 border-t border-[#E5E7EB]/70">
                  {socialLinks.map((social, idx) => (
                    <span key={social.label} className="inline-flex items-center gap-3">
                      {idx > 0 && <span className="text-[#E5E7EB]" aria-hidden="true">·</span>}
                      <a
                        href={sanitizeUrl(social.href)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#111111] underline-offset-4 hover:underline transition-colors"
                      >
                        {social.label}
                      </a>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Slim Matte Charcoal Bottom Bar */}
      <div className="bg-[#111111] text-[#F8F9FA]/80 text-[11px] sm:text-xs">
        <div className="max-w-[1360px] mx-auto px-4 pr-16 sm:px-6 lg:px-10 py-2.5 sm:py-3.5 flex flex-wrap items-center justify-between gap-2">
          <p>{settings.copyrightText || `© 2026 ${settings.brandName}. All rights reserved.`}</p>
          <p className="hidden sm:block text-[#F8F9FA]/65 font-mono-tabular">
            {settings.footerDomain || 'chairangan.com'}
          </p>
        </div>
      </div>
    </footer>
  );
}
