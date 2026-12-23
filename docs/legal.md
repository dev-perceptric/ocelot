# Terms and Privacy: open points for legal review

`/terms` (a formal agreement) and `/privacy` are written from how Ocelot actually works today, and no lawyer has reviewed them yet. Before the public beta, a lawyer should review them and settle these points.

| # | Point | Why it matters |
|---|---|---|
| 1 | The legal entity that runs Ocelot, its registered address and country | The Terms name Perceptric LLC and its address. The Privacy page still says "Ocelot" |
| 2 | Governing law and where disputes are handled | Delaware law and courts in both. In `/terms` (Section 11) it starts on the date in `src/lib/termsNotice.ts`, after an email to everyone with an account, sent from Admin → Emails. Check the consumer part (11.5) for the countries where candidates live |
| 3 | Vietnam Decree 13/2023 on personal data protection: consent wording, the data protection impact assessment, and the cross-border transfer filing (data is stored in Singapore) | Most candidates are in Vietnam (check) |
| 4 | Singapore PDPA and other Southeast Asian laws for candidates and employers there | Launch market is Vietnam and Southeast Asia |
| 5 | Minimum age (16 now) | Labour and data rules for minors differ by country |
| 6 | Liability wording (section 9 of the Terms) | Formal wording, with no cap in dollars. Many candidates are consumers, and some countries (the EU and UK, check) want consumer terms to be easy to understand, so ask whether a plain summary is needed |
| 7 | Paid listings: refund wording, tax and invoices | Needed before payments ship (Milestone 5) |
| 8 | Data processing terms with OVHcloud, Resend, Google and Anthropic | The Privacy page lists them as service providers. Anthropic (Claude API) gets a résumé's text and a job post only when a candidate runs a résumé check (`docs/m12-resume-check.md`); confirm its commercial terms (no training on API data, how long it keeps requests) and the transfer to the US |
| 9 | `hello@joinocelot.com` must reach a real inbox | Both pages give it as the contact. Set up forwarding in Namecheap or an inbox before launch |
| 10 | Retention periods for email logs, server logs and backups | The Privacy page says "only as long as needed"; real numbers are better |
| 11 | Résumé check wording on the Privacy page and in the check's dialog | It says the résumé text goes to Anthropic for the check, is not stored by Ocelot, and that only the result is saved. Under Decree 13/2023, check whether running the check counts as consent for the transfer |
| 12 | API terms (`/terms/api`): liability limit, Delaware law and courts, and the rule against reselling the data | Written as a formal agreement and not reviewed by a lawyer yet. The registered address is in `src/lib/apiTerms.ts` |
| 13 | People named in job posts we sell through the API | The Privacy page says how to have a name taken out, and Admin → Removals does it. Check whether the EU, UK or California rules ask for more |

When the pages change, update the "Last updated" date at the top of each. When the API terms change, add a migration with the new `data_terms_version()`, change `TERMS_VERSION`, and email API customers 30 days before.
