import { Link } from 'react-router-dom';
import { Seo } from '../../components/Seo';
import { PageHero, Section } from '../../components/ui/Section';
import { Breadcrumbs } from '../../components/ui/Breadcrumbs';
import { useSettings } from '../../hooks/useSiteData';

function useLegalParty() {
  const s = useSettings();
  const name = s.legal.registeredName || s.businessName;
  const reg = s.legal.registrationNumber ? ` (registration number ${s.legal.registrationNumber})` : '';
  const officerEmail = s.legal.informationOfficerEmail || s.contact.email;
  const officer = s.legal.informationOfficerName
    ? `${s.legal.informationOfficerName}${officerEmail ? `, ${officerEmail}` : ''}`
    : officerEmail || 'our Information Officer via our Contact page';
  return { s, name, reg, officer, officerEmail };
}

export function PrivacyPolicy() {
  const { s, name, reg, officer } = useLegalParty();
  return (
    <>
      <Seo pageKey="privacy-policy" title="Privacy Policy" description={`How ${s.businessName} collects, uses and protects your personal information in line with POPIA.`} />
      <PageHero title="Privacy Policy" intro="How we collect, use and protect your personal information.">
        <div className="mt-6"><Breadcrumbs items={[{ label: 'Privacy policy' }]} /></div>
      </PageHero>
      <Section>
        <article className="prose-fw mx-auto max-w-3xl">
          <p>
            {name}
            {reg} ("{s.businessName}", "we", "us") respects your privacy. This policy explains how we process personal information in accordance with the
            Protection of Personal Information Act 4 of 2013 (POPIA).
          </p>
          <h2>1. Information we collect</h2>
          <ul>
            <li><strong>Enquiries and availability checks:</strong> first name, surname, email address, phone number and property address.</li>
            <li><strong>Free WiFi test bookings:</strong> your preferred date and time, notes you provide and confirmation of the property address.</li>
            <li><strong>Customer accounts:</strong> the details above, plus your login email. Passwords are handled by our authentication provider and are never stored by us in readable form.</li>
            <li><strong>Referrals:</strong> the referral code used and which customer referred you. If you were referred, the person who referred you can see your first name, the initial of your surname and the progress of your enquiry, but never your contact details or address.</li>
            <li><strong>Account activity:</strong> when you share your referral link (WhatsApp or copy), when someone opens it, the referrals it brings in, profile changes and your last login. We use this to run the referral programme and prevent abuse. It is deleted together with your account.</li>
            <li><strong>Technical information:</strong> limited technical data (such as a one-way hashed IP address) used to prevent spam and abuse, and website analytics if enabled.</li>
          </ul>
          <h2>2. Why we collect it</h2>
          <ul>
            <li>To check internet availability at your address and respond to your enquiry.</li>
            <li>To arrange and carry out your free WiFi signal test and any installation.</li>
            <li>To manage your customer account and the referral programme, including attributing referrals and any rewards.</li>
            <li>To protect our website and users against fraud, spam and misuse.</li>
            <li>To send you marketing messages, <strong>only if you separately opted in</strong>. You can opt out at any time.</li>
          </ul>
          <h2>3. Legal basis and consent</h2>
          <p>
            We process your information with your consent, to take steps at your request before entering a contract, to perform our contract with you, and
            for our legitimate interest in preventing fraud. Consent to marketing is always optional and separate from consent to process your enquiry.
          </p>
          <h2>4. Who we share it with</h2>
          <p>
            We do not sell your personal information. We share it only with service providers who help us operate (for example cloud hosting, technicians and,
            when configured, messaging providers for email, SMS or WhatsApp), who must keep it confidential and secure. Our database is hosted on
            Supabase and our website on Vercel. These providers may store data outside South Africa under appropriate safeguards as required by section 72 of POPIA.
          </p>
          <h2>5. How we protect it</h2>
          <p>
            Access to personal information is restricted to authorised staff. Customers can only view their own account and referral information. We use
            encrypted connections, secure authentication, access rules on our database and server-side checks for sensitive operations.
          </p>
          <h2>6. How long we keep it</h2>
          <p>
            We keep enquiry information for up to {s.legal.leadRetentionMonths} months if it does not lead to a service, and customer information for as long
            as you have an account or as required by law. After that it is deleted or de-identified.
          </p>
          <h2>7. Your rights</h2>
          <p>Under POPIA you may:</p>
          <ul>
            <li>ask what personal information we hold about you and request a copy;</li>
            <li>ask us to correct or delete your information;</li>
            <li>object to processing and withdraw consent, including for marketing;</li>
            <li>request deletion of your account (available from your customer dashboard);</li>
            <li>
              lodge a complaint with the Information Regulator (South Africa) at{' '}
              <a href="https://inforegulator.org.za" target="_blank" rel="noopener noreferrer">inforegulator.org.za</a>.
            </li>
          </ul>
          <h2>8. Contact our Information Officer</h2>
          <p>For any privacy request or question, contact {officer}.</p>
          <h2>9. Cookies and analytics</h2>
          <p>
            We use essential browser storage to keep you logged in and to remember a referral code for up to 30 days so the referral is attributed correctly. If
            website analytics is enabled we use Google Analytics with IP anonymisation; analytics is not used on account or administrator pages.
          </p>
          <h2>10. Changes</h2>
          <p>We may update this policy from time to time. The latest version will always be on this page.</p>
          <p>
            See also our <Link to="/terms">Terms and Conditions</Link>.
          </p>
        </article>
      </Section>
    </>
  );
}

export function Terms() {
  const { s, name, reg } = useLegalParty();
  return (
    <>
      <Seo pageKey="terms" title="Terms and Conditions" description={`Terms and conditions for using the ${s.businessName} website, free WiFi test bookings and referral programme.`} />
      <PageHero title="Terms and Conditions" intro="Please read these terms before using our website and services.">
        <div className="mt-6"><Breadcrumbs items={[{ label: 'Terms and conditions' }]} /></div>
      </PageHero>
      <Section>
        <article className="prose-fw mx-auto max-w-3xl">
          <p>
            These terms apply to your use of the {s.businessName} website operated by {name}
            {reg}. By using this website you agree to these terms.
          </p>
          <h2 id="your-details">1. Your details when you check availability</h2>
          <p>
            When you fill in our availability form, {s.businessName} uses your name, contact details and address only to assist you: to check whether our
            internet services are available at your address and whether you qualify, to contact you about your enquiry, and to arrange a free WiFi test if you
            ask for one. If you came to us through a customer's referral link, we also record that you were referred by that customer. We do not sell your
            information. You can withdraw your consent at any time by contacting us. Our <Link to="/privacy-policy">Privacy Policy</Link> explains your rights.
          </p>
          <h2>2. Availability checks</h2>
          <p>
            Submitting an availability enquiry does not guarantee that service is available at your address. Availability is confirmed only after our team has
            reviewed your enquiry and, where needed, completed a WiFi signal test.
          </p>
          <h2>3. Free WiFi test bookings</h2>
          <ul>
            <li>A booking made online is a request until our team confirms it.</li>
            <li>We may need to reschedule a booking and will contact you if so.</li>
            <li>The free WiFi test carries no cost and no obligation to buy a service.</li>
            <li>An adult must be present at the property during the test.</li>
          </ul>
          <h2>4. Packages and pricing</h2>
          <p>Packages, speeds and prices shown on this website may change. The terms of your service agreement apply to any service you sign up for.</p>
          <h2>5. Customer accounts</h2>
          <ul>
            <li>You must provide accurate information and keep your password secure.</li>
            <li>We may suspend accounts that are used fraudulently or in breach of these terms.</li>
            <li>You may request deletion of your account at any time from your dashboard.</li>
          </ul>
          <h2>6. Referral programme</h2>
          <ul>
            <li>Each customer receives a unique referral code that cannot be changed or transferred.</li>
            <li>Self-referrals, duplicate enquiries and referrals obtained through spam or misleading claims do not qualify.</li>
            <li>A referral is attributed to the referral code used when the enquiry is first submitted, and this cannot be changed afterwards.</li>
            <li>
              Rewards, where offered, only become eligible once {s.businessName} confirms the referred person's qualifying installation. Reward terms are shown in your
              account dashboard and may be changed or withdrawn for future referrals.
            </li>
            <li>Our decision on the validity of a referral is final, subject to applicable law.</li>
          </ul>
          <h2>7. Acceptable use</h2>
          <p>You may not misuse this website, submit false information, attempt to access other people's information, or interfere with its security.</p>
          <h2>8. Liability</h2>
          <p>
            To the extent permitted by law, including the Consumer Protection Act, we are not liable for indirect losses arising from use of this website.
            Nothing in these terms limits rights you have under South African law.
          </p>
          <h2>9. Privacy</h2>
          <p>
            Our <Link to="/privacy-policy">Privacy Policy</Link> explains how we handle your personal information.
          </p>
          <h2>10. Governing law</h2>
          <p>These terms are governed by the laws of the Republic of South Africa.</p>
        </article>
      </Section>
    </>
  );
}
