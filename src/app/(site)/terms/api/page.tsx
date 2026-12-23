import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { ADDRESS, TERMS_DAY } from "@/lib/apiTerms";

export const metadata: Metadata = {
  title: "API terms", alternates: { canonical: "/terms/api" },
  description: "What you can build with the Ocelot API, what isn't allowed, and how credits, payments and refunds work.",
};

// What API customers agree to with a tick (src/lib/apiTerms.ts keeps the version). When a rule here changes, its date changes
// too, and customers get an email 30 days before (section 16). docs/legal.md lists the points for a lawyer.
export default function ApiTerms() {
  return (
    <LegalPage
      title="Ocelot API terms"
      updated={TERMS_DAY}
      intro={<p>These terms say what you can build with the Ocelot API, what you pay, and what we both promise each other. We&apos;ve kept them plain, so you can read them in one sitting. If something isn&apos;t clear, write to <a href="mailto:hello@joinocelot.com">hello@joinocelot.com</a> before you start building.</p>}
      sections={[
        {
          id: "who", title: "Who these terms are for", body: (
            <>
              <p>These terms cover the Ocelot API at api.joinocelot.com, the keys you make for it, and everything you get from it.</p>
              <ul>
                <li><strong>&quot;We&quot; and &quot;us&quot;</strong> mean Perceptric LLC, the company in Delaware, United States, that runs Ocelot.{ADDRESS ? ` Our address is ${ADDRESS}.` : null}</li>
                <li><strong>&quot;You&quot;</strong> means the business that has the API account.</li>
                <li><strong>&quot;The data&quot;</strong> means anything the API sends you, such as jobs, company details and counts.</li>
              </ul>
              <p>The API is for businesses, including people who work for themselves. It isn&apos;t meant for private or household use. You must be 18 or older, and allowed to agree to these terms for your business. You can&apos;t use the API if sanctions or export laws that apply to you or to us forbid it.</p>
              <p>You agree to these terms when you tick the box to make an API account or buy credits. <Link href="/terms">Ocelot&apos;s general terms</Link> still cover the rest of the site. If the two disagree about the API, these terms count. If you&apos;ve signed a separate agreement with us, that one comes first.</p>
            </>
          ),
        },
        {
          id: "account", title: "Your account and keys", body: (
            <>
              <ul>
                <li><strong>Keep your details right.</strong> We use your email address to tell you about changes, so it needs to reach you.</li>
                <li><strong>Use one account for each business.</strong> Making extra accounts to collect free credits, or to get around a limit, isn&apos;t allowed.</li>
                <li><strong>Keep your keys secret.</strong> People who work for you can use them for your work, and that includes contractors. You&apos;re responsible for what they do with them.</li>
                <li><strong>Act quickly if a key leaks.</strong> Switch it off on your account page, then write to us. Credits used before you switch it off count as yours, because we can&apos;t tell who made the calls.</li>
              </ul>
            </>
          ),
        },
        {
          id: "use", title: "What you can do with the data", body: (
            <>
              <p>You can use the data in your business anywhere in the world, as long as you follow these terms. This permission is for you alone, and we can give the same permission to others. For example, you can:</p>
              <ul>
                <li>Show jobs on your website, in your app or in your newsletter. That includes pages that anyone can open and that search engines can find.</li>
                <li>Build the data into your own product, and show it to your customers there.</li>
                <li>Find customers, fill in your own customer records, or study a market.</li>
                <li>Share results with a client you work for. For example, an agency can give a client the list of companies it found for that client&apos;s campaign. The client can use it for its own work, and can&apos;t pass it on.</li>
                <li>Publish totals, charts and findings that you work out from the data. Please name Ocelot as the source, so readers know where the numbers come from.</li>
                <li>Use AI tools and other service providers that handle the data for you, as long as they don&apos;t use it for purposes of their own.</li>
              </ul>
              <p>You don&apos;t have to show our name or logo next to the jobs.</p>
            </>
          ),
        },
        {
          id: "not-allowed", title: "What isn't allowed", body: (
            <>
              <p>These rules protect the companies and people in the data, and they keep the API worth paying for. You must not:</p>
              <ul>
                <li><strong>Sell or pass on the data by itself.</strong> For example, you can&apos;t offer it to others as a file, a feed or an API of your own, or list it on a data marketplace. Results for a client, as in section 3, are fine. Your customers can still export the records they&apos;ve picked in your product, for their own work. They can&apos;t get all of the data or a large part of it, and they can&apos;t pass it on.</li>
                <li><strong>Build a replacement for Ocelot&apos;s data.</strong> That means a product whose main purpose is to supply job or company data to other businesses.</li>
                <li><strong>Publish lists of companies by tool, topic or signal</strong> on pages that are open to everyone. You can show those lists to people who log in to your product. This rule doesn&apos;t cover jobs, which you can show in public.</li>
                <li><strong>Train AI models for others.</strong> You can&apos;t use the data to train a model that you offer to other people, or sell it as training data.</li>
                <li><strong>Judge a person with it.</strong> You can&apos;t use the data to decide on someone&apos;s job, loan, insurance or home, or to build a profile of a private person.</li>
                <li><strong>Put back what we took out.</strong> We remove contact details from job posts. Please don&apos;t try to work them out or add them again.</li>
                <li><strong>Mislead people or break the law.</strong> That includes spam, discrimination, and making it look like Ocelot or a company in the data works with you when it doesn&apos;t.</li>
                <li><strong>Get around the rules of the API.</strong> For example, you can&apos;t share keys outside your business, avoid the limits, copy Ocelot&apos;s data with bots, or test our security without asking first.</li>
              </ul>
              <p>If you&apos;d like to do something on this list, tell us about it. We&apos;re open to talking, and we can agree on something separate in writing.</p>
            </>
          ),
        },
        {
          id: "showing-jobs", title: "When you show jobs to people", body: (
            <>
              <p>A job post matters a lot to the person reading it, so these rules are firm. When you show jobs:</p>
              <ul>
                <li>Link each one to the employer&apos;s own page, with the <code>url</code> or <code>apply_url</code> that comes with it.</li>
                <li>Never ask anyone to pay to apply.</li>
                <li>Don&apos;t take applications for an employer unless that employer has agreed to it.</li>
                <li>Don&apos;t say or hint that the employer posted the job with you.</li>
                <li>Don&apos;t change what the post means. You can shorten it, translate it or lay it out in your own way.</li>
                <li>Follow the laws on job ads in the places where you show them.</li>
              </ul>
            </>
          ),
        },
        {
          id: "removed-jobs", title: "Closed and removed jobs", body: (
            <>
              <p>Checking whether your jobs are still open is free, and <Link href="/docs/api/job-status">Check job status</Link> shows how.</p>
              <ul>
                <li><strong>If you show jobs,</strong> you must check them at least every 3 days. Take down the closed ones, or label them as closed. Once a day is better for the people using your site.</li>
                <li><strong>If a job comes back as <code>removed</code>,</strong> you must stop showing it and delete your copy within 7 days. That includes copies your customers can reach through your product. Copies in backups can stay until the backup runs out.</li>
                <li><strong>If you keep jobs without showing them,</strong> you must check them at least once a month, and delete the removed ones.</li>
                <li><strong>If we write to you</strong> and ask you to delete a job, a company or a person&apos;s details, you must do it within 7 days. We only ask when a company or a person has asked us, or when the law requires it.</li>
              </ul>
              <p>You can keep totals and findings that no longer contain the job or the company itself.</p>
            </>
          ),
        },
        {
          id: "people", title: "People's details", body: (
            <>
              <p>Job posts can name people, such as a hiring manager. We take out email addresses and phone numbers with a program, and once in a while it may miss one.</p>
              <ul>
                <li>Once you have the data, you&apos;re responsible for any personal details in your copy, under the privacy laws that apply to you. We&apos;re responsible for ours. Neither of us handles them for the other.</li>
                <li>Keep the data secure, and delete personal details when you no longer need them.</li>
                <li>If someone asks you to correct or delete their details, please do what the law asks. Then let us know, so we can fix our copy too.</li>
              </ul>
              <p>Our <Link href="/privacy">Privacy page</Link> explains how we handle your own details.</p>
            </>
          ),
        },
        {
          id: "ownership", title: "Who owns what", body: (
            <>
              <ul>
                <li><strong>Job posts belong to the companies that wrote them.</strong> Company names and logos belong to their owners too. We don&apos;t own these, so we can&apos;t give you rights in them that we don&apos;t have.</li>
                <li><strong>The API, its docs and the work we add are ours.</strong> That covers how the data is collected and sorted, such as job areas, tools, topics and signals. You can use them as these terms say, and they stay ours.</li>
                <li><strong>What you build is yours.</strong></li>
                <li><strong>Your ideas help us.</strong> If you suggest something, we can use it without paying you or asking again.</li>
                <li><strong>We&apos;ll ask before we use your name.</strong> We won&apos;t put your name or logo in our marketing unless you&apos;ve said yes.</li>
              </ul>
            </>
          ),
        },
        {
          id: "credits", title: "Credits", body: (
            <>
              <ul>
                <li><strong>What they buy:</strong> a new job costs 1 credit, and a new company costs 3. A job or company you already had is free again for 90 days. <Link href="/docs/api/credits">Understand credits</Link> has the details.</li>
                <li><strong>Free credits:</strong> each account gets 250 a month. They arrive on the 1st, and unused ones don&apos;t carry over. They&apos;re an extra, so we may change or stop them. We&apos;ll email you at least 30 days before we do.</li>
                <li><strong>Bought credits:</strong> they last 12 months from the day they&apos;re added. We use the ones that end soonest first.</li>
                <li><strong>They aren&apos;t money.</strong> You can&apos;t swap them for cash, sell them or move them to another account. The refunds in section 10 are the exception.</li>
                <li><strong>Price changes don&apos;t touch credits you already have.</strong> They&apos;ll still get you the same number of jobs and companies.</li>
              </ul>
            </>
          ),
        },
        {
          id: "payment", title: "Payment, tax and refunds", body: (
            <>
              <ul>
                <li><strong>Payment:</strong> you pay once for a pack, in US dollars, and nothing renews by itself. Stripe takes the payment on its own page.</li>
                <li><strong>Tax:</strong> our prices don&apos;t include tax. If we have to collect tax from you, you&apos;ll see it before you pay. Any other tax on your purchase is yours to handle, such as VAT that a business reports itself.</li>
                <li><strong>Changed your mind?</strong> You can get the full price back within 30 days, as long as you haven&apos;t used any credits from that pack. Write to <a href="mailto:hello@joinocelot.com">hello@joinocelot.com</a> from the email address on your account.</li>
                <li><strong>Something went wrong?</strong> If we charged you by mistake, or the API sent you broken data, tell us within 30 days. We&apos;ll give back the credits or the money for what went wrong.</li>
                <li><strong>In other cases,</strong> we don&apos;t refund packs that are partly used or older than 30 days, unless these terms or the law say so.</li>
              </ul>
              <p>Please write to us before you ask your bank to take a payment back, because we can usually fix it faster. We may pause your account while a bank looks into a payment.</p>
            </>
          ),
        },
        {
          id: "changes-to-the-api", title: "Limits and changes to the API", body: (
            <>
              <ul>
                <li><strong>Limits:</strong> the <Link href="/docs/api/limits">limits page</Link> says how many calls you can make. We may slow down calls that put the API at risk for others.</li>
                <li><strong>Names stay the same:</strong> we keep the promises on the <Link href="/docs/api/changes">changes page</Link>, so an update shouldn&apos;t break what you&apos;ve built.</li>
                <li><strong>The data can change.</strong> A company may ask to be left out, a job board system may stop sharing its jobs, or the law may make us leave out a field, such as the full job text. If a change takes away a large part of what you paid for, you can ask for your money back for the credits you haven&apos;t used.</li>
                <li><strong>If we close the API,</strong> we&apos;ll email you at least 90 days before. We&apos;ll also refund the bought credits you haven&apos;t used by then.</li>
              </ul>
            </>
          ),
        },
        {
          id: "ending", title: "Ending or pausing an account", body: (
            <>
              <p><strong>You can leave at any time.</strong> Deleting your Ocelot login also deletes your API account, its keys and any credits you haven&apos;t used. If you&apos;d like a refund that section 10 gives you, write to us before you delete it.</p>
              <p><strong>You can keep the data you already have.</strong> Sections 3 to 8 still apply to it. You won&apos;t be able to check whether jobs are still open, so you must stop showing them as open within 3 days.</p>
              <p><strong>We may pause or close an account</strong> if it breaks these terms, puts people or the API at risk, or has a payment that was taken back. We may also have to do it by law.</p>
              <ul>
                <li>We&apos;ll tell you why, unless the law stops us.</li>
                <li>If you can put it right, we&apos;ll give you 10 days to do so. In serious cases, we may act right away.</li>
                <li>If we close your account because you seriously broke these terms, you must delete the data within 30 days, and we don&apos;t refund unused credits.</li>
                <li>If we close it for any other reason, we&apos;ll refund the bought credits you haven&apos;t used.</li>
              </ul>
            </>
          ),
        },
        {
          id: "expect", title: "What to expect from the data", body: (
            <>
              <p>We work hard to keep the data right, and <Link href="/docs/api/about-the-data">Where the data comes from</Link> is open about its limits. Some of it is our own reading of a job post. For example, a post that names a tool doesn&apos;t prove that the company uses it. It&apos;s best to check anything important before you act on it.</p>
              <p>As far as the law allows, we provide the API and the data &quot;as is&quot; and &quot;as available&quot;. We don&apos;t promise that they&apos;ll be complete, correct or always there. We also give no other warranties, including implied ones about quality, fitness for a purpose, or not infringing other people&apos;s rights. It&apos;s up to you to make sure that your use of the data is allowed where you are.</p>
            </>
          ),
        },
        {
          id: "problems", title: "If something goes wrong", body: (
            <>
              <p><strong>Claims about how you use the data.</strong> If someone makes a claim against us because you broke these terms or the law, or because of how you used the data, you&apos;ll cover the costs. That includes reasonable legal fees. We&apos;ll tell you about the claim quickly, let you lead the defense, and give you reasonable help.</p>
              <p><strong>Limits on what we owe each other.</strong> As far as the law allows:</p>
              <ul>
                <li>Our total responsibility to you is limited to what you paid us in the 12 months before the claim, or $100 if that&apos;s more.</li>
                <li>Neither of us is responsible for indirect losses, such as lost profit, lost customers or lost data.</li>
                <li>These limits don&apos;t cover claims you have to pay for under this section, money you owe us, or use of the data that section 4 forbids.</li>
              </ul>
              <p>Nothing here limits a responsibility that the law doesn&apos;t let us limit, such as for fraud.</p>
            </>
          ),
        },
        {
          id: "law", title: "Law and disputes", body: (
            <>
              <p>The laws of the State of Delaware, United States, apply to these terms, without its rules on choosing another law. The United Nations convention on selling goods doesn&apos;t apply.</p>
              <p>If we disagree, let&apos;s talk first. Write to us, and we&apos;ll both try to settle it within 30 days. If that doesn&apos;t work, the state and federal courts in Delaware will decide, and we both accept that. Either of us can still go to any court right away to stop misuse of data or keys.</p>
            </>
          ),
        },
        {
          id: "changes", title: "Changes to these terms", body: (
            <>
              <p>We may update these terms. We&apos;ll email you at least 30 days before an important change takes effect, unless the law gives us less time. If you don&apos;t agree with it, you can stop using the API before then and get your money back for the bought credits you haven&apos;t used. Using the API after that date means you accept the new terms. Small fixes, such as a spelling mistake, only change the date at the top.</p>
            </>
          ),
        },
        {
          id: "last-rules", title: "A few last rules", body: (
            <>
              <ul>
                <li>You can&apos;t hand your account to someone else without asking us, unless they&apos;re buying your whole business. If someone else takes over Ocelot, these terms move with it, and we&apos;ll tell you.</li>
                <li>If a court says one part of these terms doesn&apos;t count, the rest still does.</li>
                <li>If one of us doesn&apos;t act on a broken rule right away, we can still act on it later.</li>
                <li>Neither of us is responsible for delays that we can&apos;t control, such as a natural disaster.</li>
                <li>Sections 3 to 8, 10, and 12 to 17 still apply after your account ends.</li>
                <li>These terms and the pages they link to are the whole agreement between us about the API. If there&apos;s a translation, the English version counts.</li>
              </ul>
            </>
          ),
        },
        {
          id: "contact", title: "Contact", body: (
            <>
              <p>Write to <a href="mailto:hello@joinocelot.com">hello@joinocelot.com</a> with any question about these terms. If you&apos;re not sure whether your idea is allowed, tell us what you&apos;d like to build. We&apos;re happy to look at it with you before you spend time on it.</p>
            </>
          ),
        },
      ]}
    />
  );
}
