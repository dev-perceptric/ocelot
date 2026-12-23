import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { LegalPage } from "@/components/LegalPage";
import { ADDRESS, TERMS_DAY } from "@/lib/apiTerms";

export const metadata: Metadata = {
  title: "API Terms of Service", alternates: { canonical: "/terms/api" },
  description: "The agreement that governs access to the Ocelot API: license, restrictions, credits, fees, refunds, warranties and liability.",
};

// What API customers agree to with a tick (src/lib/apiTerms.ts keeps the version). This page is a contract, so it's written
// in formal legal language, unlike the rest of the site. The plain version is content/api-docs/using-the-data.md. When a
// rule here changes, its version changes too, and customers get an email 30 days before (Section 16). Other pages and an
// email name sections by number, so keep the order. docs/legal.md lists the points for a lawyer.
const MAIL = <a href="mailto:hello@joinocelot.com">hello@joinocelot.com</a>;
const Clause = ({ n, title, children }: { n: string; title: string; children: ReactNode }) => <p><strong>{n} {title}.</strong> {children}</p>;
const Term = ({ children }: { children: ReactNode }) => <strong>“{children}”</strong>;

export default function ApiTerms() {
  return (
    <LegalPage
      title="Ocelot API Terms of Service"
      updated={TERMS_DAY}
      intro={
        <>
          <p>These API Terms of Service (these <Term>Terms</Term>) constitute a legally binding agreement between Perceptric LLC, a Delaware limited liability company with its address at {ADDRESS} (<Term>Provider</Term>), and the business that registers for, accesses or uses the API (<Term>Customer</Term>). Provider and Customer are each a <Term>Party</Term> and together the <Term>Parties</Term>.</p>
          <p>BY SELECTING THE CHECKBOX INDICATING ACCEPTANCE OF THESE TERMS, CUSTOMER AGREES TO BE BOUND BY THEM. IF CUSTOMER DOES NOT AGREE TO THESE TERMS, CUSTOMER SHALL NOT ACCESS OR USE THE API.</p>
        </>
      }
      sections={[
        {
          id: "who", title: "Definitions, Eligibility and Acceptance", body: (
            <>
              <Clause n="1.1" title="Definitions">In these Terms, the following capitalized terms have the meanings set forth below:</Clause>
              <ol>
                <li><Term>API</Term> means the Ocelot application programming interface made available at api.joinocelot.com, together with all API Keys and Documentation.</li>
                <li><Term>API Key</Term> means any credential issued through the Customer Account for the purpose of authenticating requests to the API.</li>
                <li><Term>Credit</Term> means a prepaid or complimentary unit of entitlement that is redeemable solely for Data in accordance with Section 9.</li>
                <li><Term>Customer Account</Term> means the API account registered by or on behalf of Customer.</li>
                <li><Term>Customer Product</Term> means any website, application, newsletter, product or service that is owned or operated by Customer.</li>
                <li><Term>Data</Term> means all information returned by or obtained through the API, including Job Postings, company information and aggregate counts.</li>
                <li><Term>Documentation</Term> means the technical and usage documentation published by Provider at <Link href="/docs/api">joinocelot.com/docs/api</Link>, as amended from time to time.</li>
                <li><Term>End User</Term> means any customer or user of a Customer Product.</li>
                <li><Term>Job Posting</Term> means any employment listing, or portion thereof, included in the Data.</li>
                <li><Term>Personal Data</Term> means any information relating to an identified or identifiable natural person.</li>
                <li><Term>Purchased Credits</Term> means Credits for which Customer has paid a fee.</li>
                <li><Term>Source Company</Term> means the employer or other entity to which a Job Posting or item of company information relates.</li>
              </ol>
              <Clause n="1.2" title="Eligibility">The API is offered exclusively for business and professional use, including use by sole proprietors, and is not offered for personal, family or household purposes. The individual accepting these Terms represents and warrants that such individual (i) is at least eighteen (18) years of age; and (ii) has full power and authority to bind Customer to these Terms.</Clause>
              <Clause n="1.3" title="Sanctions and Export Controls">Customer shall not access or use the API where such access or use is prohibited by any sanctions or export control laws applicable to either Party.</Clause>
              <Clause n="1.4" title="Acceptance">Customer accepts these Terms upon selecting the applicable checkbox when registering a Customer Account or purchasing Credits.</Clause>
              <Clause n="1.5" title="Order of Precedence">The <Link href="/terms">Ocelot Terms</Link> continue to govern all other use of the Ocelot website. In the event of a conflict with respect to the API, the following order of precedence shall apply: (i) any separate written agreement executed by the Parties; (ii) these Terms; and (iii) the Ocelot Terms.</Clause>
            </>
          ),
        },
        {
          id: "account", title: "Customer Account and API Keys", body: (
            <>
              <Clause n="2.1" title="Accuracy of Information">Customer shall provide, and shall at all times maintain, accurate and current account information, including a valid email address at which Customer is able to receive notices under these Terms.</Clause>
              <Clause n="2.2" title="Single Account">Customer shall maintain no more than one (1) Customer Account per business. Customer shall not register additional accounts for the purpose of obtaining complimentary Credits or circumventing any usage limit.</Clause>
              <Clause n="2.3" title="Confidentiality of API Keys">Customer shall keep all API Keys confidential. Customer may permit its employees and contractors to use API Keys solely on Customer’s behalf, and shall be liable for all acts and omissions of such persons in connection therewith.</Clause>
              <Clause n="2.4" title="Compromised API Keys">Upon becoming aware of any actual or suspected unauthorized disclosure or use of an API Key, Customer shall promptly revoke the affected API Key through the Customer Account and notify Provider in writing. Customer shall be responsible for all Credits consumed through an API Key prior to its revocation, irrespective of whether such consumption was authorized by Customer.</Clause>
            </>
          ),
        },
        {
          id: "use", title: "Grant of License", body: (
            <>
              <Clause n="3.1" title="License">Subject to Customer’s continuing compliance with these Terms, Provider grants to Customer a non-exclusive, worldwide license to access the API and to use the Data for Customer’s business purposes. Such license is non-transferable except as provided in Section 17.1, and may not be sublicensed except to the extent expressly provided in these Terms.</Clause>
              <Clause n="3.2" title="Permitted Uses">Without limiting the generality of Section 3.1, Customer may:</Clause>
              <ol>
                <li>display Job Postings in a Customer Product, including on pages that are publicly accessible and capable of being indexed by search engines;</li>
                <li>incorporate the Data into a Customer Product and make the Data available to End Users therein;</li>
                <li>use the Data to identify prospective customers, to supplement Customer’s own customer records, and to conduct market research;</li>
                <li>provide to a client the results of services performed by Customer for that client, <em>provided that</em> the client uses such results solely for its own internal purposes and does not further distribute them;</li>
                <li>publish aggregate statistics, charts and findings derived from the Data, <em>provided that</em> Customer identifies Ocelot as the source thereof; and</li>
                <li>engage third-party service providers, including providers of artificial intelligence tools, to process the Data on Customer’s behalf, <em>provided that</em> no such provider uses the Data for its own purposes.</li>
              </ol>
              <Clause n="3.3" title="Attribution">Except as provided in Section 3.2(e), Customer is not required to display Provider’s name or logo in connection with the Data.</Clause>
              <Clause n="3.4" title="Reservation of Rights">All rights not expressly granted to Customer under these Terms are reserved by Provider.</Clause>
            </>
          ),
        },
        {
          id: "not-allowed", title: "Restrictions", body: (
            <>
              <Clause n="4.1" title="Prohibited Conduct">Customer shall not, and shall not authorize or permit any third party to:</Clause>
              <ol>
                <li><strong>Resale and Redistribution:</strong> sell, license, distribute or otherwise make available the Data on a standalone basis, including by means of any file, feed, application programming interface or data marketplace, except as expressly permitted under Section 3.2(d) and Section 4.2;</li>
                <li><strong>Competing Data Products:</strong> use the API or the Data to create or offer any product or service the principal purpose of which is to supply job data or company data to other businesses;</li>
                <li><strong>Public Company Lists:</strong> publish, on any page accessible to the general public, any list of companies compiled by reference to a tool, topic or signal, <em>provided that</em> this restriction shall not apply to the display of such lists to authenticated End Users or to the public display of Job Postings;</li>
                <li><strong>Training of Artificial Intelligence Models:</strong> use the Data to train any artificial intelligence or machine learning model that is made available to third parties, or sell or supply the Data as training data;</li>
                <li><strong>Decisions Concerning Individuals:</strong> use the Data, in whole or in part, to determine any individual’s eligibility for employment, credit, insurance or housing, or to compile a profile of any private individual;</li>
                <li><strong>Reidentification:</strong> derive, reconstruct or reinsert any contact details or other information that Provider has removed from the Data;</li>
                <li><strong>Unlawful or Deceptive Conduct:</strong> use the API or the Data in violation of applicable law, to transmit unsolicited communications in violation of applicable law, to engage in unlawful discrimination, or to misrepresent any affiliation with, or endorsement by, Provider or any Source Company; or</li>
                <li><strong>Circumvention:</strong> disclose any API Key outside Customer’s business other than as permitted under Section 2.3, circumvent any usage limit, extract data from Ocelot by automated means other than the API, or conduct any security testing of Provider’s systems without Provider’s prior written consent.</li>
              </ol>
              <Clause n="4.2" title="Exports by End Users">Notwithstanding Section 4.1(a), Customer may permit an End User to export individual records selected by that End User within a Customer Product for that End User’s own internal use. Customer shall not permit any End User to obtain all or a substantial portion of the Data, or to further distribute any exported records.</Clause>
              <Clause n="4.3" title="Exceptions">Any exception to this Section 4 shall be effective only if set forth in a separate written agreement with Provider.</Clause>
            </>
          ),
        },
        {
          id: "showing-jobs", title: "Display of Job Postings", body: (
            <>
              <Clause n="5.1" title="Display Requirements">Where Customer displays any Job Posting, Customer shall:</Clause>
              <ol>
                <li>include with each Job Posting a link to the Source Company’s own page, using the <code>url</code> or <code>apply_url</code> value supplied with such Job Posting;</li>
                <li>not charge, or permit any third party to charge, any individual a fee to apply for a position;</li>
                <li>not accept applications on behalf of a Source Company without that Source Company’s authorization;</li>
                <li>not state or imply that the Source Company placed the Job Posting with Customer;</li>
                <li>not alter the meaning of any Job Posting, it being understood that Customer may abridge, translate or reformat a Job Posting; and</li>
                <li>comply with all laws governing employment advertising in each jurisdiction in which the Job Posting is displayed.</li>
              </ol>
            </>
          ),
        },
        {
          id: "removed-jobs", title: "Verification, Removal and Deletion of Data", body: (
            <>
              <Clause n="6.1" title="Status Verification">Customer may verify the status of Job Postings without charge by the method described in the Documentation under <Link href="/docs/api/job-status">Check job status</Link>.</Clause>
              <Clause n="6.2" title="Displayed Job Postings">Customer shall verify the status of each displayed Job Posting not less than once every three (3) days, and shall promptly remove each closed Job Posting from display or conspicuously identify it as closed.</Clause>
              <Clause n="6.3" title="Stored Job Postings">Customer shall verify the status of each Job Posting that is stored but not displayed not less than once per month.</Clause>
              <Clause n="6.4" title="Removed Job Postings">Where the API returns a status of <code>removed</code> for any Job Posting, Customer shall cease all display thereof and delete all copies within seven (7) days, including copies accessible to End Users. Copies retained in routine backups may be retained until such backups expire in the ordinary course.</Clause>
              <Clause n="6.5" title="Deletion Requests">Customer shall delete any Job Posting, company information or Personal Data identified in a written request from Provider within seven (7) days of such request. Provider shall issue such a request only where a Source Company or affected individual has so requested, or where required by law.</Clause>
              <Clause n="6.6" title="Retention of Aggregates">Nothing in this Section 6 requires Customer to delete aggregate statistics or findings that no longer contain the relevant Job Posting or company information.</Clause>
            </>
          ),
        },
        {
          id: "people", title: "Personal Data", body: (
            <>
              <Clause n="7.1" title="Presence of Personal Data">Customer acknowledges that Job Postings may contain Personal Data, including the names of hiring personnel. Provider employs automated means to remove email addresses and telephone numbers from Job Postings, but does not warrant that all such information will be removed.</Clause>
              <Clause n="7.2" title="Independent Responsibility">Each Party is independently responsible for the Personal Data in its possession or control and shall comply with all privacy and data protection laws applicable to it. Neither Party processes such Personal Data on behalf of the other.</Clause>
              <Clause n="7.3" title="Security and Retention">Customer shall implement and maintain appropriate safeguards to protect the Data, and shall delete Personal Data when it is no longer required for the purpose for which it is held.</Clause>
              <Clause n="7.4" title="Requests of Individuals">Where Customer receives a request from an individual to correct or delete Personal Data contained in the Data, Customer shall respond to such request in accordance with applicable law and shall notify Provider thereof, so that Provider may correct its own records.</Clause>
              <Clause n="7.5" title="Customer Information">Provider’s collection and use of information relating to Customer and its personnel is described in the <Link href="/privacy">Ocelot Privacy Policy</Link>.</Clause>
            </>
          ),
        },
        {
          id: "ownership", title: "Intellectual Property", body: (
            <>
              <Clause n="8.1" title="Third-Party Content">As between the Parties and any Source Company, Job Postings, company names, trademarks and logos remain the property of their respective owners. Provider claims no ownership thereof and grants no rights therein beyond those that Provider is entitled to grant.</Clause>
              <Clause n="8.2" title="Provider Property">As between the Parties, Provider retains all right, title and interest in and to the API, the Documentation, and the selection, arrangement, classification and enrichment of the Data, including the assignment of job areas, tools, topics and signals, subject only to the license granted in Section 3.</Clause>
              <Clause n="8.3" title="Customer Property">As between the Parties, and subject to Sections 8.1 and 8.2, Customer retains all right, title and interest in and to each Customer Product.</Clause>
              <Clause n="8.4" title="Feedback">Provider may use any suggestion or other feedback submitted by Customer without restriction, compensation or further consent.</Clause>
              <Clause n="8.5" title="Publicity">Provider shall not use Customer’s name or logo in any marketing material without Customer’s prior consent.</Clause>
            </>
          ),
        },
        {
          id: "credits", title: "Credits", body: (
            <>
              <Clause n="9.1" title="Consumption">One (1) Credit shall be consumed for each new Job Posting, and three (3) Credits for each new company, delivered through the API. No additional Credit shall be consumed for redelivery of the same Job Posting or company within ninety (90) days. Further particulars are set forth in the Documentation under <Link href="/docs/api/credits">Understand credits</Link>.</Clause>
              <Clause n="9.2" title="Complimentary Credits">Provider makes available to each Customer Account two hundred fifty (250) complimentary Credits per calendar month, issued on the first day of the month. Unused complimentary Credits expire at the end of the month in which they are issued. Provider may modify or discontinue complimentary Credits upon not less than thirty (30) days’ prior notice by email.</Clause>
              <Clause n="9.3" title="Purchased Credits">Purchased Credits expire twelve (12) months after the date on which they are added to the Customer Account. Credits shall be consumed in order of expiration, commencing with those that expire earliest.</Clause>
              <Clause n="9.4" title="No Cash Value">Credits do not constitute currency or property, have no cash value, and may not be redeemed for cash, resold or transferred to another account, except for refunds expressly provided for in these Terms.</Clause>
              <Clause n="9.5" title="Price Changes">No change in Provider’s prices shall reduce the quantity of Data for which previously issued Purchased Credits may be redeemed.</Clause>
            </>
          ),
        },
        {
          id: "payment", title: "Fees, Taxes and Refunds", body: (
            <>
              <Clause n="10.1" title="Fees">Purchased Credits are sold in packs for a one-time fee, payable in advance in United States dollars. Purchases do not renew automatically. Payments are processed by Stripe on its own payment page.</Clause>
              <Clause n="10.2" title="Taxes">All fees are stated exclusive of taxes. Any tax that Provider is required by law to collect shall be disclosed to Customer prior to payment. Customer shall be responsible for all other taxes arising from its purchase, including any value added tax subject to self-assessment by Customer.</Clause>
              <Clause n="10.3" title="Refund of Unused Packs">Customer may obtain a full refund of the fee paid for a pack by written request sent to {MAIL}, from the email address associated with the Customer Account, within thirty (30) days of purchase, <em>provided that</em> no Credit from such pack has been consumed.</Clause>
              <Clause n="10.4" title="Billing Errors and Defective Data">Where Customer has been charged in error, or the API has delivered materially defective Data, Customer shall notify Provider within thirty (30) days of the occurrence, and Provider shall restore the affected Credits or refund the corresponding amount.</Clause>
              <Clause n="10.5" title="No Other Refunds">Except as expressly provided in these Terms or required by applicable law, fees are non-refundable, including fees for any pack that has been partially consumed or was purchased more than thirty (30) days prior to the request.</Clause>
              <Clause n="10.6" title="Payment Disputes">Customer shall use reasonable efforts to resolve any billing dispute with Provider before initiating a chargeback or payment reversal. Provider may suspend the Customer Account while any such chargeback or reversal is pending.</Clause>
            </>
          ),
        },
        {
          id: "changes-to-the-api", title: "Usage Limits, Modification and Discontinuation", body: (
            <>
              <Clause n="11.1" title="Usage Limits">Use of the API is subject to the limits published in the Documentation under <Link href="/docs/api/limits">Limits</Link>. Provider may restrict the rate of any requests that jeopardize the availability of the API to others.</Clause>
              <Clause n="11.2" title="Compatibility">Provider shall make changes to the API in accordance with the commitments published in the Documentation under <Link href="/docs/api/changes">Changes</Link>.</Clause>
              <Clause n="11.3" title="Changes to the Data">Customer acknowledges that the scope of the Data may change, including where a Source Company requests exclusion, a job board system ceases to make its listings available, or applicable law requires the omission of any field, including the full text of Job Postings. Where any such change removes a substantial part of that for which Customer has paid, Customer may request a refund of the fees attributable to its unused Purchased Credits.</Clause>
              <Clause n="11.4" title="Discontinuation">Provider may discontinue the API upon not less than ninety (90) days’ prior notice by email, in which event Provider shall refund the fees attributable to all Purchased Credits remaining unused on the date of discontinuation.</Clause>
            </>
          ),
        },
        {
          id: "ending", title: "Term, Suspension and Termination", body: (
            <>
              <Clause n="12.1" title="Term">These Terms take effect upon Customer’s acceptance and remain in effect until terminated in accordance with this Section 12.</Clause>
              <Clause n="12.2" title="Termination by Customer">Customer may terminate these Terms at any time by deleting its Ocelot login. Such deletion permanently deletes the Customer Account, all API Keys and all unused Credits. Any request for a refund to which Customer is entitled under Section 10 must be submitted prior to such deletion.</Clause>
              <Clause n="12.3" title="Suspension and Termination by Provider">Provider may suspend or terminate the Customer Account where (i) Customer is in breach of these Terms; (ii) Customer’s use poses a risk to any individual or to the API; (iii) any payment has been reversed; or (iv) Provider is required to do so by law.</Clause>
              <Clause n="12.4" title="Notice and Cure">Provider shall notify Customer of the grounds for any suspension or termination, unless prohibited by law. Where the breach is capable of cure, Customer shall have ten (10) days from such notice in which to cure it, <em>provided that</em> Provider may act with immediate effect in serious cases.</Clause>
              <Clause n="12.5" title="Effect of Termination">Upon termination:</Clause>
              <ol>
                <li>Customer may retain and use Data obtained prior to termination, subject to Sections 3 through 8, which shall continue to apply thereto, and shall cease to display any Job Posting as open within three (3) days;</li>
                <li>where Provider terminates for Customer’s serious breach of these Terms, Customer shall, notwithstanding paragraph (a), delete all Data within thirty (30) days, and no refund of unused Credits shall be due; and</li>
                <li>where Provider terminates for any other reason, Provider shall refund the fees attributable to Customer’s unused Purchased Credits.</li>
              </ol>
            </>
          ),
        },
        {
          id: "expect", title: "Disclaimer of Warranties", body: (
            <>
              <Clause n="13.1" title="Nature of the Data">Customer acknowledges that certain Data reflects Provider’s own interpretation of Job Postings, as described in the Documentation under <Link href="/docs/api/about-the-data">Where the data comes from</Link>. By way of example, a reference to a tool in a Job Posting does not establish that the Source Company uses such tool. Customer shall independently verify any Data upon which it intends to rely.</Clause>
              <Clause n="13.2" title="Disclaimer">TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, THE API AND THE DATA ARE PROVIDED “AS IS” AND “AS AVAILABLE”, AND PROVIDER DISCLAIMS ALL WARRANTIES, WHETHER EXPRESS, IMPLIED, STATUTORY OR OTHERWISE, INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, TITLE AND NON-INFRINGEMENT. PROVIDER DOES NOT WARRANT THAT THE API OR THE DATA WILL BE ACCURATE, COMPLETE, UNINTERRUPTED OR ERROR-FREE.</Clause>
              <Clause n="13.3" title="Lawfulness of Use">Customer is solely responsible for determining that its use of the Data is lawful in each jurisdiction in which it operates.</Clause>
            </>
          ),
        },
        {
          id: "problems", title: "Indemnification and Limitation of Liability", body: (
            <>
              <Clause n="14.1" title="Indemnification by Customer">Customer shall defend, indemnify and hold harmless Provider from and against all third-party claims, and all resulting damages, liabilities, costs and expenses, including reasonable attorneys’ fees, arising out of or relating to (i) Customer’s breach of these Terms; (ii) Customer’s violation of applicable law; or (iii) Customer’s use of the Data.</Clause>
              <Clause n="14.2" title="Indemnification Procedure">Provider shall give Customer prompt notice of any such claim, permit Customer to control the defense thereof, and provide reasonable cooperation.</Clause>
              <Clause n="14.3" title="Exclusion of Damages">TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, NEITHER PARTY SHALL BE LIABLE TO THE OTHER FOR ANY INDIRECT, INCIDENTAL, SPECIAL OR CONSEQUENTIAL DAMAGES, INCLUDING LOSS OF PROFITS, CUSTOMERS OR DATA, ARISING OUT OF OR RELATING TO THESE TERMS.</Clause>
              <Clause n="14.4" title="Limitation of Liability">TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, PROVIDER’S TOTAL AGGREGATE LIABILITY ARISING OUT OF OR RELATING TO THESE TERMS SHALL NOT EXCEED THE GREATER OF (I) THE AMOUNTS PAID BY CUSTOMER TO PROVIDER FOR THE API DURING THE TWELVE (12) MONTHS PRECEDING THE EVENT GIVING RISE TO THE CLAIM; AND (II) ONE HUNDRED UNITED STATES DOLLARS (US$100).</Clause>
              <Clause n="14.5" title="Exceptions">Sections 14.3 and 14.4 shall not limit (i) Customer’s obligations under Section 14.1; (ii) Customer’s obligation to pay amounts due to Provider; or (iii) Customer’s liability for any use of the API or the Data in breach of Section 4. Nothing in these Terms excludes or limits any liability that may not be excluded or limited under applicable law, including liability for fraud.</Clause>
            </>
          ),
        },
        {
          id: "law", title: "Governing Law and Dispute Resolution", body: (
            <>
              <Clause n="15.1" title="Governing Law">These Terms shall be governed by and construed in accordance with the laws of the State of Delaware, United States of America, without regard to its conflict of laws principles. The United Nations Convention on Contracts for the International Sale of Goods shall not apply.</Clause>
              <Clause n="15.2" title="Informal Resolution">Prior to commencing any proceeding, the Party asserting a dispute shall give written notice thereof to the other Party, and the Parties shall attempt in good faith to resolve the dispute within thirty (30) days of such notice.</Clause>
              <Clause n="15.3" title="Jurisdiction and Venue">Any dispute not so resolved shall be subject to the exclusive jurisdiction of the state and federal courts located in the State of Delaware, and each Party irrevocably submits to the personal jurisdiction and venue of such courts.</Clause>
              <Clause n="15.4" title="Injunctive Relief">Notwithstanding the foregoing, either Party may at any time seek injunctive or other equitable relief in any court of competent jurisdiction to prevent or restrain the misuse of Data or API Keys.</Clause>
            </>
          ),
        },
        {
          id: "changes", title: "Amendments", body: (
            <>
              <Clause n="16.1" title="Material Amendments">Provider may amend these Terms from time to time. Provider shall give Customer not less than thirty (30) days’ prior notice by email of any material amendment, unless a shorter period is required by law.</Clause>
              <Clause n="16.2" title="Right to Reject">If Customer does not agree to a material amendment, Customer may cease using the API before the amendment takes effect and obtain a refund of the fees attributable to its unused Purchased Credits. Customer’s use of the API after the effective date of an amendment constitutes acceptance thereof.</Clause>
              <Clause n="16.3" title="Non-Material Amendments">Corrections and other non-material amendments take effect upon publication of the revised Terms.</Clause>
            </>
          ),
        },
        {
          id: "last-rules", title: "General Provisions", body: (
            <>
              <Clause n="17.1" title="Assignment">Customer shall not assign or transfer these Terms or the Customer Account without Provider’s prior consent, except to a successor to all of Customer’s business. Provider may assign these Terms to any successor to the operation of Ocelot upon notice to Customer. These Terms are binding upon and inure to the benefit of the Parties and their permitted successors and assigns.</Clause>
              <Clause n="17.2" title="Severability">If any provision of these Terms is held to be invalid or unenforceable, the remaining provisions shall remain in full force and effect.</Clause>
              <Clause n="17.3" title="No Waiver">No failure or delay by either Party in exercising any right under these Terms shall operate as a waiver thereof.</Clause>
              <Clause n="17.4" title="Force Majeure">Neither Party shall be liable for any delay in performance caused by circumstances beyond its reasonable control, including natural disasters.</Clause>
              <Clause n="17.5" title="Survival">Sections 3 through 8, 10, and 12 through 17 shall survive termination of these Terms.</Clause>
              <Clause n="17.6" title="Entire Agreement">These Terms, together with the pages expressly referenced herein, constitute the entire agreement between the Parties with respect to the API, subject to any separate written agreement described in Section 1.5.</Clause>
              <Clause n="17.7" title="Governing Language">In the event of any inconsistency between the English version of these Terms and any translation, the English version shall prevail.</Clause>
              <Clause n="17.8" title="Interpretation">Headings are for convenience only and shall not affect interpretation. The word “including” means “including without limitation”.</Clause>
            </>
          ),
        },
        {
          id: "contact", title: "Notices", body: (
            <>
              <Clause n="18.1" title="Notices to Provider">All notices, requests and inquiries to Provider under these Terms shall be made in writing and sent to {MAIL}.</Clause>
              <Clause n="18.2" title="Notices to Customer">Provider may give notice to Customer by email to the address associated with the Customer Account.</Clause>
              <Clause n="18.3" title="Inquiries Regarding Permitted Use">Customer may submit an inquiry as to whether a proposed use is permitted under these Terms. The submission of an inquiry does not itself constitute authorization of the proposed use.</Clause>
            </>
          ),
        },
      ]}
    />
  );
}
