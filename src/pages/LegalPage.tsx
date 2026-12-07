import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { submitContactMessage } from '../services/firestoreService';

export type LegalSlug = 'about' | 'contact' | 'privacy' | 'terms' | 'shipping' | 'refund';

const LEGAL_CONTENT: Record<
  LegalSlug,
  {
    kicker: string;
    title: string;
    description: string;
    sections: Array<{ heading: string; body: string }>;
  }
> = {
  about: {
    kicker: 'Brand Philosophy',
    title: 'About NEXORA',
    description: 'Discover More. Live Better. The story and curation philosophy behind NEXORA.',
    sections: [
      {
        heading: 'Designed for Elevated Everyday Rituals',
        body: 'NEXORA was created around a simple belief: everyday objects should deliver lasting material satisfaction without visual noise. From bead-blasted titanium chronographs and acoustic headphones to precision matte-black kitchen instruments and botanical skincare, every release is vetted for build integrity and understated elegance.',
      },
      {
        heading: 'Serving India & International Destinations',
        body: 'We partner directly with specialized craft manufacturers and vetted international fulfillment hubs to deliver curated luxury goods seamlessly across India (with INR pricing, Razorpay, and eligible Cash on Delivery) and global markets (with live USD conversion and Stripe checkout).',
      },
      {
        heading: 'Transparency & Honest Operations',
        body: 'We maintain clear dispatch timelines, real-time courier tracking, verified payment processing, and authentic customer reviews so every purchase carries complete confidence.',
      },
    ],
  },
  contact: {
    kicker: 'Client Concierge',
    title: 'Contact Us',
    description: 'Reach NEXORA Client Care for order assistance, international shipping, or partnership inquiries.',
    sections: [
      {
        heading: 'Concierge Hours',
        body: 'Monday to Saturday, 9:30 AM – 7:00 PM IST. For order inquiries, include your NEXORA Order ID (NXR-YYYY-XXXXX) for priority assistance.',
      },
    ],
  },
  privacy: {
    kicker: 'Legal & Compliance',
    title: 'Privacy Policy',
    description: 'How NEXORA collects, protects, and isolates customer data and order information.',
    sections: [
      {
        heading: 'Information We Collect',
        body: 'We collect only the details required to process orders, provide customer accounts, and deliver shipments: your name, email address, mobile number, shipping address, and order history. Payment card details are processed exclusively by Razorpay or Stripe and are never stored on NEXORA servers.',
      },
      {
        heading: 'Data Isolation & Security',
        body: 'Customer accounts and orders are stored in Google Cloud Firestore with strict access rules so only you and authorized NEXORA administrators can view your personal details. Public order tracking uses one-way cryptographic verification hashes with zero exposed personal contact data.',
      },
      {
        heading: 'Your Rights',
        body: 'You may update your profile and saved addresses anytime from your Account page, or contact Client Care to request account data export or deletion.',
      },
    ],
  },
  terms: {
    kicker: 'Legal & Compliance',
    title: 'Terms & Conditions',
    description: 'Terms governing purchases, pricing, and international fulfillment on NEXORA.',
    sections: [
      {
        heading: 'Pricing & Multi-Currency Conversion',
        body: 'All product prices are anchored in Indian Rupees (INR) and converted dynamically into US Dollars (USD) using live foreign-exchange reference rates. Final billed totals, applicable shipping fees, and any coupon discounts are clearly itemized prior to checkout confirmation.',
      },
      {
        heading: 'Order Verification & Fulfillment',
        body: 'Online payments via Razorpay and Stripe are confirmed only after cryptographic server-side verification. Cash on Delivery orders within India are subject to eligibility limits and address verification prior to supplier dispatch.',
      },
      {
        heading: 'Intellectual Property',
        body: 'All NEXORA brand marks, product curation copy, and photography are protected and may not be reproduced without written authorization.',
      },
    ],
  },
  shipping: {
    kicker: 'Fulfillment & Logistics',
    title: 'Shipping Policy',
    description: 'Domestic India and international shipping timelines, fees, and courier tracking.',
    sections: [
      {
        heading: 'India Delivery',
        body: 'Complimentary express shipping applies on Indian orders of ₹4,999 or above; orders below ₹4,999 carry a flat ₹199 courier fee. Typical delivery takes 3–7 business days depending on destination pin code.',
      },
      {
        heading: 'International Delivery',
        body: 'We ship to the United States, United Kingdom, UAE, Singapore, Canada, Australia, Germany, France, and Japan. Complimentary international shipping applies on orders of $180 USD or above; standard international tracked courier is $24 USD with estimated delivery in 7–14 business days.',
      },
      {
        heading: 'Customs & Tracking',
        body: 'Every shipped order receives a courier tracking number visible via the NEXORA Track Order page. International customs duties or import taxes, where applicable by destination country law, are the responsibility of the recipient.',
      },
    ],
  },
  refund: {
    kicker: 'Client Protection',
    title: 'Refund & Return Policy',
    description: '14-day return eligibility, cancellation window, and refund processing timelines.',
    sections: [
      {
        heading: 'Order Cancellations',
        body: 'Customers may cancel an order directly from their Account page while its status remains "Order Placed". Once an order moves into Processing or Shipped with our fulfillment partner, cancellation is no longer automatic and follows our return process.',
      },
      {
        heading: '14-Day Return Window',
        body: 'Unused items in original packaging with all tags and accessories intact are eligible for return or exchange within 14 days of delivery. Skincare and fragrance seals must remain unopened for hygiene reasons unless received damaged.',
      },
      {
        heading: 'Refund Processing',
        body: 'Approved refunds for Razorpay or Stripe orders are returned to the original payment method within 5–7 business days after quality inspection. COD refunds are issued via verified bank transfer or UPI.',
      },
    ],
  },
};

export const LegalPage: React.FC<{ slug: LegalSlug }> = ({ slug }) => {
  const { setPageMeta } = useRouter();
  const { user, profile } = useAuth();
  const { setAuthModalOpen, pushToast } = useStore();

  const content = LEGAL_CONTENT[slug];

  const [name, setName] = useState(profile?.displayName || user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    setPageMeta({
      title: `${content.title} — NEXORA`,
      description: content.description,
      jsonLd: null,
    });
  }, [content, setPageMeta]);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      setAuthModalOpen(true);
      pushToast('Please sign in to send a verified inquiry to NEXORA Client Care.');
      return;
    }
    setSending(true);
    try {
      await submitContactMessage({
        userId: user.uid,
        name,
        email,
        subject,
        message,
      });
      setSent(true);
      setSubject('');
      setMessage('');
      pushToast('Your message has been received by NEXORA Client Care.', 'success');
    } catch {
      pushToast('Unable to send message right now. Please try again.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-10">
      <div className="pb-8 border-b border-[#E6E2DA] space-y-2">
        <p className="text-xs tracking-[0.22em] uppercase text-[#9F7C38]">{content.kicker}</p>
        <h1 className="font-display text-4xl sm:text-5xl text-[#0B0B0D]">{content.title}</h1>
        <p className="text-sm text-[#52504C]">{content.description}</p>
      </div>

      <div className="space-y-8">
        {content.sections.map((sec) => (
          <section key={sec.heading} className="space-y-2.5">
            <h2 className="font-display text-2xl text-[#0B0B0D]">{sec.heading}</h2>
            <p className="text-sm sm:text-[15px] text-[#3A3835] leading-relaxed">{sec.body}</p>
          </section>
        ))}
      </div>

      {slug === 'contact' && (
        <div className="bg-white border border-[#E6E2DA] p-7 sm:p-8 space-y-5">
          <h2 className="font-display text-2xl text-[#0B0B0D]">Send an Inquiry</h2>
          {sent ? (
            <div className="p-4 bg-[#F3F8F4] border border-[#C6DFCB] flex items-center gap-3 text-sm text-[#245A31]">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>Thank you. Your inquiry has been logged and our team will respond promptly.</span>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-medium text-[#3A3835] mb-1">
                    Full Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-medium text-[#3A3835] mb-1">
                    Email Address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="contact-subject" className="block text-xs font-medium text-[#3A3835] mb-1">
                  Subject
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  required
                  minLength={2}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Order inquiry, sizing, or international shipping"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
                />
              </div>
              <div>
                <label htmlFor="contact-message" className="block text-xs font-medium text-[#3A3835] mb-1">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  required
                  minLength={10}
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
                />
              </div>
              <button
                type="submit"
                disabled={sending}
                className="px-7 py-3 bg-[#0B0B0D] text-white text-sm font-medium hover:bg-[#232327] disabled:opacity-50 cursor-pointer"
              >
                {sending ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
