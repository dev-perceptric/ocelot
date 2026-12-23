import type { Metadata } from "next";
import Link from "next/link";
import { Clause, LegalPage, Term } from "@/components/LegalPage";
import { ADDRESS } from "@/lib/apiTerms";
import { EFFECTIVE_DAY } from "@/lib/termsNotice";

export const metadata: Metadata = {
  title: "Terms of Service", alternates: { canonical: "/terms" },
  description: "The agreement that governs use of the Ocelot website by candidates, employers and visitors.",
};

// A contract, so it's in formal legal language like the API terms (terms/api/page.tsx), unlike the rest of the site.
// Users are told before an important change takes effect (Section 10.2), so a new obligation needs that notice first.
const MAIL = <a href="mailto:hello@joinocelot.com">hello@joinocelot.com</a>;

export default function Terms() {
  return (
    <LegalPage
      title="Ocelot Terms of Service"
      updated="23 December 2026"
      intro={
        <>
          <p>These Terms of Service (these <Term>Terms</Term>) constitute a legally binding agreement between Perceptric LLC, a Delaware limited liability company with its address at {ADDRESS} (<Term>Provider</Term>), and each person who registers an Account or accesses or uses the Services (<Term>User</Term>).</p>
          <p>BY REGISTERING AN ACCOUNT OR USING THE SERVICES, USER AGREES TO BE BOUND BY THESE TERMS. IF USER DOES NOT AGREE TO THESE TERMS, USER SHALL NOT ACCESS OR USE THE SERVICES.</p>
        </>
      }
      sections={[
        {
          id: "about", title: "Definitions and Nature of the Services", body: (
            <>
              <Clause n="1.1" title="Definitions">In these Terms, the following capitalized terms have the meanings set forth below:</Clause>
              <ol>
                <li><Term>Account</Term> means a user account registered on the Services.</li>
                <li><Term>Candidate</Term> means any User who uses the Services to search for, track or apply for employment.</li>
                <li><Term>Employer</Term> means any company or other entity on whose behalf a Listing is published or applicants are managed through the Services.</li>
                <li><Term>Employer User</Term> means any User who publishes Listings or manages applicants on behalf of an Employer.</li>
                <li><Term>Listing</Term> means any employment listing made available through the Services.</li>
                <li><Term>Services</Term> means the Ocelot website at joinocelot.com and the functionality made available through it.</li>
                <li><Term>User Content</Term> means any information, document or other material that User submits to the Services.</li>
              </ol>
              <Clause n="1.2" title="Nature of the Services">The Services constitute a marketplace through which Employers may publish Listings and manage applicants, and through which Candidates may find employment opportunities and organize their search for employment. Provider is neither the employer with respect to any Listing nor a recruitment agency.</Clause>
              <Clause n="1.3" title="No Guarantee of Outcome">Provider does not represent or warrant that use of the Services will result in any interview, offer of employment or hire.</Clause>
              <Clause n="1.4" title="Privacy and Related Terms">Provider’s processing of personal data is described in the <Link href="/privacy">Ocelot Privacy Policy</Link>. Access to and use of the Ocelot API is governed by the <Link href="/terms/api">API Terms of Service</Link>, in which these Terms are referred to as the “Ocelot Terms”.</Clause>
            </>
          ),
        },
        {
          id: "accounts", title: "Eligibility and Accounts", body: (
            <>
              <Clause n="2.1" title="Eligibility">User represents and warrants that User is at least sixteen (16) years of age.</Clause>
              <Clause n="2.2" title="Accuracy of Information">User shall provide accurate information and shall keep such information current.</Clause>
              <Clause n="2.3" title="Personal Use of Accounts">Each Account is personal to one (1) individual and shall not be shared.</Clause>
              <Clause n="2.4" title="Security and Responsibility">User acknowledges that access to an Account is authenticated by means of User’s email. User shall maintain the security of such email and shall be responsible for all activity occurring under User’s Account.</Clause>
            </>
          ),
        },
        {
          id: "candidates", title: "Provisions Applicable to Candidates", body: (
            <>
              <Clause n="3.1" title="Submission of Applications">Where Candidate submits an application through the Services, the materials so submitted shall be delivered to the applicable Employer. Each Employer is solely responsible for its hiring process, including whether to respond to any application.</Clause>
              <Clause n="3.2" title="Third-Party Sites">Certain Listings direct Candidate to a third-party website in order to apply. Use of any such website is governed by the terms of that website.</Clause>
              <Clause n="3.3" title="Application Tracker">The application tracker is provided for Candidate’s own use. Candidate shall not submit personal data of any other individual to the application tracker without a legitimate reason.</Clause>
            </>
          ),
        },
        {
          id: "employers", title: "Provisions Applicable to Employers", body: (
            <>
              <Clause n="4.1" title="Authority">Each Employer User represents and warrants that such Employer User is duly authorized to act on behalf of the applicable Employer.</Clause>
              <Clause n="4.2" title="Employer Obligations">Each Employer User shall, and shall cause the applicable Employer to:</Clause>
              <ol>
                <li>publish only Listings that relate to genuine and currently available positions and that contain accurate particulars, including the locations from which the Employer is able to hire and, where disclosed, compensation;</li>
                <li>not require or request that any Candidate pay a fee in order to apply, interview, receive training or be hired;</li>
                <li>comply with all employment, anti-discrimination and data protection laws applicable to the Employer’s hiring activities;</li>
                <li>use the information of each applicant solely for the purpose of considering such applicant for the position to which the applicant applied, and maintain the security of such information; and</li>
                <li>keep the Employer’s company profile accurate.</li>
              </ol>
              <Clause n="4.3" title="Verification Designations">The designations “Email verified” and “Company verified” refer solely to the verification performed by Provider and shall not be construed as any further representation, warranty or endorsement.</Clause>
              <Clause n="4.4" title="Review of Listings">Provider reviews Listings submitted by Employer Users prior to publication and may require modification of, decline to publish, or remove any Listing.</Clause>
            </>
          ),
        },
        {
          id: "paid", title: "Paid Listings", body: (
            <>
              <Clause n="5.1" title="Fees and Disclosure">Provider may charge a fee for certain Listings. Provider shall disclose the applicable fee, the features included and the duration of the Listing prior to payment.</Clause>
              <Clause n="5.2" title="Commencement">The paid period of a Listing commences upon publication of that Listing.</Clause>
              <Clause n="5.3" title="Unpublished Listings">Where Provider declines, following review, to publish a Listing for which a fee has been paid, the Employer shall receive either the return of the applicable listing credit or a refund.</Clause>
            </>
          ),
        },
        {
          id: "not-allowed", title: "Prohibited Conduct", body: (
            <>
              <Clause n="6.1" title="Restrictions">User shall not:</Clause>
              <ol>
                <li>engage in any fraudulent scheme, publish any fictitious Listing, promote any pyramid scheme, or publish any Listing for the purpose of collecting personal data for an unrelated purpose;</li>
                <li>harass, discriminate against or mislead any person;</li>
                <li>copy Listings or other data from the Services in bulk, or access the Services by automated means, without Provider’s permission; or</li>
                <li>circumvent or attempt to circumvent any security measure, or access or attempt to access any account or data without authorization.</li>
              </ol>
              <Clause n="6.2" title="Programmatic Access">Job and company data are made available for programmatic use exclusively through the <Link href="/docs/api">Ocelot API</Link>, subject to the <Link href="/terms/api">API Terms of Service</Link>. Section 6.1(c) shall not apply to use of the Ocelot API in accordance with those terms.</Clause>
            </>
          ),
        },
        {
          id: "content", title: "User Content", body: (
            <>
              <Clause n="7.1" title="Ownership">As between Provider and User, User retains all right, title and interest in and to User Content.</Clause>
              <Clause n="7.2" title="License to Provider">User grants to Provider a license to store and display User Content as required for the provision of the Services, including the public display of published Listings and their inclusion in job search results and search engines, and to use User Content to operate and improve the Services.</Clause>
            </>
          ),
        },
        {
          id: "ending", title: "Suspension and Termination", body: (
            <>
              <Clause n="8.1" title="Termination by User">User may terminate these Terms at any time by deleting User’s Account through <Link href="/app/settings">Settings</Link>.</Clause>
              <Clause n="8.2" title="Suspension and Termination by Provider">Provider may suspend or terminate any Account or Employer profile, or remove any Listing, that is in breach of these Terms or that poses a risk to any person. Provider shall notify User of the grounds for such action where practicable.</Clause>
            </>
          ),
        },
        {
          id: "liability", title: "Disclaimer of Warranties and Limitation of Liability", body: (
            <>
              <Clause n="9.1" title="Disclaimer of Warranties">TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, THE SERVICES ARE PROVIDED “AS IS” AND “AS AVAILABLE”, WITHOUT WARRANTY OF ANY KIND, WHETHER EXPRESS OR IMPLIED, INCLUDING ANY WARRANTY THAT THE SERVICES WILL BE UNINTERRUPTED, ACCURATE OR ERROR-FREE.</Clause>
              <Clause n="9.2" title="Responsibility of Employers">Each Employer is solely responsible for its Listings and hiring decisions.</Clause>
              <Clause n="9.3" title="Limitation of Liability">TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, PROVIDER SHALL NOT BE LIABLE FOR ANY LOSS ARISING OUT OF OR RELATING TO USE OF THE SERVICES, ANY LISTING, OR ANY DEALINGS BETWEEN CANDIDATES AND EMPLOYERS.</Clause>
              <Clause n="9.4" title="Non-Excludable Rights">Nothing in these Terms excludes or limits any right or liability that may not be excluded or limited under applicable law.</Clause>
            </>
          ),
        },
        {
          id: "changes", title: "Amendments", body: (
            <>
              <Clause n="10.1" title="Right to Amend">Provider may amend these Terms from time to time by publishing the revised Terms on this page and revising the date set forth above.</Clause>
              <Clause n="10.2" title="Notice of Material Amendments">Provider shall give User notice of any material amendment by email or through the Services before such amendment takes effect.</Clause>
              <Clause n="10.3" title="Acceptance">User’s use of the Services after the effective date of an amendment constitutes acceptance thereof.</Clause>
            </>
          ),
        },
        {
          id: "law", title: "Governing Law and Dispute Resolution", body: (
            <>
              <Clause n="11.1" title="Effective Date">This Section 11 takes effect on {EFFECTIVE_DAY}.</Clause>
              <Clause n="11.2" title="Governing Law">These Terms shall be governed by and construed in accordance with the laws of the State of Delaware, United States of America, without regard to its conflict of laws principles.</Clause>
              <Clause n="11.3" title="Informal Resolution">Prior to commencing any proceeding, the party asserting a dispute shall give written notice thereof to the other party, and User and Provider shall attempt in good faith to resolve the dispute within thirty (30) days of such notice.</Clause>
              <Clause n="11.4" title="Jurisdiction and Venue">Subject to Section 11.5, any dispute not so resolved shall be subject to the exclusive jurisdiction of the state and federal courts located in the State of Delaware, and User and Provider each submit to the personal jurisdiction and venue of such courts.</Clause>
              <Clause n="11.5" title="Consumer Protections">Where User uses the Services for purposes outside User’s trade, business or profession, nothing in this Section 11 deprives User of (i) any protection afforded by mandatory provisions of the law of User’s country of residence; or (ii) any right under such law to bring or defend proceedings in the courts of that country.</Clause>
              <Clause n="11.6" title="Urgent Relief">Nothing in this Section 11 prevents User or Provider from seeking urgent injunctive relief in any court of competent jurisdiction.</Clause>
            </>
          ),
        },
        {
          id: "contact", title: "Notices and Interpretation", body: (
            <>
              <Clause n="12.1" title="Notices to Provider">All notices and inquiries regarding these Terms shall be sent to {MAIL}.</Clause>
              <Clause n="12.2" title="Reporting of Listings">User may report a Listing by means of the “Report this job” function on the page of that Listing.</Clause>
              <Clause n="12.3" title="Interpretation">Headings are for convenience only and shall not affect interpretation. The word “including” means “including without limitation”.</Clause>
            </>
          ),
        },
      ]}
    />
  );
}
