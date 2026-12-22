import { usePageMeta } from './meta';
import { Link } from 'react-router';
import { company, site } from './content';
import { PageHeader } from './sections';

const updated = '22 December 2026';
const operator = company.legalName ?? 'ArchCRM';

function Contact() {
  return company.email ? (
    <a href={`mailto:${company.email}`}>{company.email}</a>
  ) : (
    <Link to="/contact">our contact page</Link>
  );
}

export function PrivacyPage() {
  usePageMeta('Privacy policy', site.heroBody, '/privacy');
  return (
    <>
      <PageHeader title="Privacy policy" lead={`Last updated ${updated}`} />
      <section className="site-section site-section-tight">
        <div className="site-container site-legal">
          <p>
            This policy explains what personal data {operator} (“we”, “us”) collects through this website and the ArchCRM app, why we collect it, and the choices you have. We follow the Digital Personal Data Protection Act, 2023 and the Information Technology Act, 2000.
          </p>

          <h2>What we collect</h2>
          <ul>
            <li><strong>When you ask for a demo or contact us:</strong> your name, firm name, work email, mobile number and anything you write in the message, plus the advert or page that brought you to us.</li>
            <li><strong>When you create an account:</strong> your name, email, a password (stored only as a secure hash) and your firm’s details such as name, city, GSTIN and address.</li>
            <li><strong>When your firm uses ArchCRM:</strong> the records your team enters, such as leads, clients, deals, site visits, measurements, tasks and notes. Your firm controls this data; we process it on your firm’s behalf.</li>
            <li><strong>Technical data:</strong> the IP address and browser of each request, kept in server logs for security and to fix problems. We do not use advertising or tracking cookies. Pages are counted with Cloudflare Web Analytics, which sets no cookies, and a demo request records the advert or page that sent you (UTM tags).</li>
          </ul>

          <h2>Why we use it</h2>
          <ul>
            <li>To give you access to ArchCRM and keep your account secure.</li>
            <li>To reply to your enquiry and arrange a demo.</li>
            <li>To send service messages, such as changes to your account or to these terms.</li>
            <li>To improve the product and prevent misuse.</li>
          </ul>
          <p>We do not sell personal data, and we do not use your firm’s records for advertising.</p>

          <h2>Who we share it with</h2>
          <p>
            Only with service providers who help us run ArchCRM, such as hosting, email and payment providers, under contracts that limit how they can use it, or when the law requires us to. Your firm’s records are visible only to the people your firm invites, according to the roles your firm sets.
          </p>

          <h2 id="meta-data">Data from Facebook, Instagram and WhatsApp</h2>
          <p>A firm can connect its own Meta accounts to ArchCRM. When it does, we receive and use only what that firm’s features need:</p>
          <ul>
            <li><strong>Facebook and Instagram lead ads:</strong> the name and ID of the Pages the firm chooses, and the leads people submit on those Pages’ lead forms (such as name, phone, email and the answers to the form). They appear as leads in that firm’s ArchCRM.</li>
            <li><strong>WhatsApp:</strong> the details of the WhatsApp Business number the firm connects, the messages its team sends from ArchCRM, and the messages its clients send to that number, which appear on the client’s record.</li>
          </ul>
          <p>
            We use this data only to provide these features to the firm that connected the account. We do not sell it, use it for advertising, or share it with other firms. Access tokens are stored encrypted. A firm can disconnect its Page or number at any time in Settings, after which we receive nothing more from it; removing ArchCRM from your Facebook settings has the same effect.
          </p>

          <h2>How long we keep it</h2>
          <p>
            Account and firm data is kept while your firm’s account is active. If your firm closes its account, we delete or anonymise its records within 90 days, except what we must keep by law, such as invoices. Demo requests we do not follow up are deleted after 12 months.
          </p>

          <h2>Your rights</h2>
          <p>
            You can ask us to show, correct or delete the personal data we hold about you, and withdraw consent you have given. If your data was entered by a firm that uses ArchCRM, please contact that firm first; we will help them respond. Write to <Contact /> and we will reply within 30 days.
          </p>

          <h2 id="delete-data">Deleting your data</h2>
          <p>
            To have us delete personal data we hold about you, including data we received from Facebook, Instagram or WhatsApp, email <Contact /> with the subject “Delete my data” and the phone number or email the data is linked to. We will delete it within 30 days and confirm by email. If a firm entered your details, we will ask that firm to remove them as well. A firm’s owner can also delete any lead, client or message from ArchCRM directly.
          </p>

          <h2>Security</h2>
          <p>
            Data is sent over encrypted connections, each firm’s records are kept separate, and every request is checked against the user’s role. If a breach affects your data, we will tell you and the authorities as the law requires.
          </p>

          <h2>Grievances</h2>
          <p>
            For any concern about how we handle personal data, contact our grievance officer at <Contact />. If you are not satisfied with our answer, you may complain to the Data Protection Board of India.
          </p>

          <h2>Changes</h2>
          <p>If we change this policy in a way that matters, we will tell account owners by email and update the date at the top.</p>
        </div>
      </section>
    </>
  );
}

export function TermsPage() {
  usePageMeta('Terms of service', site.heroBody, '/terms');
  return (
    <>
      <PageHeader title="Terms of service" lead={`Last updated ${updated}`} />
      <section className="site-section site-section-tight">
        <div className="site-container site-legal">
          <p>
            These terms apply when you or your firm use ArchCRM, which is provided by {operator} (“we”, “us”). By creating an account you agree to them on behalf of your firm.
          </p>

          <h2>Your account</h2>
          <ul>
            <li>The person who creates a firm becomes its owner and is responsible for who is invited and what roles they get.</li>
            <li>Keep passwords private. Tell us at once if you think someone else has access to your account.</li>
            <li>You must have the right to add the client and lead details you enter, including any consent the law requires.</li>
          </ul>

          <h2>Free trial and payment</h2>
          <ul>
            <li>Each new firm gets a 14-day free trial. No card is needed.</li>
            <li>After the trial, you pay per user per month, billed monthly or yearly in advance, plus GST, at the prices on our <Link to="/pricing">pricing page</Link>.</li>
            <li>If a payment is not made, the account becomes read-only. Your data is not deleted while the account is read-only.</li>
            <li>You can cancel at any time. Fees already paid for the current billing period are not refunded, except where the law requires.</li>
          </ul>

          <h2>Your data</h2>
          <p>
            Your firm owns the records it enters. We use them only to provide ArchCRM to you, as described in our <Link to="/privacy">privacy policy</Link>. If you close your account, we delete your firm’s records within 90 days.
          </p>

          <h2>Fair use</h2>
          <p>Do not use ArchCRM to send spam, break the law, try to access other firms’ data, or overload or reverse engineer the service.</p>

          <h2>Availability and changes</h2>
          <p>
            We work to keep ArchCRM available and your data backed up, but we cannot promise it will never be interrupted. We add and improve features over time and will give notice before removing anything your firm relies on.
          </p>

          <h2>Liability</h2>
          <p>
            ArchCRM is provided as it is. To the extent the law allows, our total liability for any claim is limited to the fees your firm paid us in the 12 months before the claim, and we are not liable for indirect losses such as lost profit.
          </p>

          <h2>Law</h2>
          <p>These terms are governed by the laws of India{company.city ? `, and the courts at ${company.city} have jurisdiction` : ''}.</p>

          <h2>Contact</h2>
          <p>Questions about these terms: write to <Contact />.</p>
        </div>
      </section>
    </>
  );
}
