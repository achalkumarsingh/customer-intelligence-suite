"""
Seed script for Knowledge Gap test data.
Run: python -m scripts.seed_knowledge_gaps
"""

import asyncio
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.database import async_session_factory, init_db
from app.models.knowledge_gap import KnowledgeGap, GapType, GapPriority, GapStatus


GAPS = [
    # --- CRITICAL ---
    {
        "topic": "Two-Factor Authentication (2FA) Setup & Recovery",
        "gap_type": GapType.MISSING_ARTICLE,
        "priority": GapPriority.CRITICAL,
        "status": GapStatus.OPEN,
        "frequency": 42,
        "evidence_ticket_ids": ["TKT-1021", "TKT-1034", "TKT-1056", "TKT-1078", "TKT-1092"],
        "suggested_article_title": "How to Set Up and Recover Two-Factor Authentication",
        "suggested_article_content": (
            "Two-Factor Authentication (2FA) adds an extra layer of security to your account. "
            "This guide covers setup, common issues, and recovery procedures.\n\n"
            "**Setup Steps:**\n"
            "1. Go to Account Settings > Security > Enable 2FA\n"
            "2. Choose your preferred method: Authenticator App or SMS\n"
            "3. Scan the QR code with your authenticator app (Google Authenticator, Authy)\n"
            "4. Enter the 6-digit code to verify setup\n"
            "5. Save your backup codes in a safe location\n\n"
            "**Common Issues:**\n"
            "- Code expired: Authenticator codes refresh every 30 seconds. Ensure your device time is synced.\n"
            "- Lost phone: Use your backup codes to log in, then update your 2FA settings.\n"
            "- App removed: Contact support with your account email and government-issued ID for manual recovery.\n\n"
            "**Recovery Process:**\n"
            "If you've lost access to your 2FA device and backup codes, submit a recovery request. "
            "Verification takes 24-48 hours. Enterprise accounts can contact their account manager directly."
        ),
    },
    {
        "topic": "Data Export and GDPR Compliance Requests",
        "gap_type": GapType.MISSING_ARTICLE,
        "priority": GapPriority.CRITICAL,
        "status": GapStatus.IN_PROGRESS,
        "frequency": 31,
        "evidence_ticket_ids": ["TKT-0987", "TKT-1003", "TKT-1019"],
        "suggested_article_title": "Handling Data Export and GDPR Right-to-Access Requests",
        "suggested_article_content": (
            "Under GDPR and similar privacy regulations, customers have the right to request their data. "
            "This article explains how to handle these requests correctly.\n\n"
            "**Types of Requests:**\n"
            "- Data Export (Article 20): Customer can download all their data\n"
            "- Data Deletion (Article 17): Right to be forgotten\n"
            "- Data Correction (Article 16): Right to rectify inaccurate data\n\n"
            "**Process for Data Export:**\n"
            "1. Verify customer identity (email + phone or government ID for high-value accounts)\n"
            "2. Log the request in the compliance tracker\n"
            "3. Initiate export from Admin > Compliance > Data Requests\n"
            "4. Export is generated within 72 hours and sent to verified email\n"
            "5. Close the ticket with compliance reference number\n\n"
            "**SLA:** GDPR requests must be fulfilled within 30 days. Escalate immediately to compliance team."
        ),
    },

    # --- HIGH ---
    {
        "topic": "Webhook Configuration and Failure Debugging",
        "gap_type": GapType.MISSING_ARTICLE,
        "priority": GapPriority.HIGH,
        "status": GapStatus.OPEN,
        "frequency": 27,
        "evidence_ticket_ids": ["TKT-1101", "TKT-1115", "TKT-1132", "TKT-1148"],
        "suggested_article_title": "Webhook Setup, Testing, and Failure Troubleshooting",
        "suggested_article_content": (
            "Webhooks allow your application to receive real-time event notifications. "
            "This guide covers configuration, testing, and debugging failed webhooks.\n\n"
            "**Setting Up Webhooks:**\n"
            "1. Navigate to Settings > Integrations > Webhooks\n"
            "2. Enter your endpoint URL (must be HTTPS)\n"
            "3. Select events to subscribe to\n"
            "4. Copy and store your webhook secret key\n"
            "5. Click Test Webhook to send a sample payload\n\n"
            "**Common Failure Reasons:**\n"
            "- 4xx errors: Your server rejected the webhook (check authentication, payload format)\n"
            "- 5xx errors: Your server had an internal error\n"
            "- Timeout: Response must be returned within 10 seconds\n"
            "- SSL errors: Ensure your SSL certificate is valid\n\n"
            "**Retry Policy:** Failed webhooks are retried with exponential backoff: 5s, 30s, 5m, 30m, 2h. "
            "After 5 failures the webhook is disabled. Check the Webhook Logs in your dashboard."
        ),
    },
    {
        "topic": "SSO / SAML Integration with Enterprise Identity Providers",
        "gap_type": GapType.MISSING_ARTICLE,
        "priority": GapPriority.HIGH,
        "status": GapStatus.OPEN,
        "frequency": 19,
        "evidence_ticket_ids": ["TKT-0901", "TKT-0923", "TKT-0944"],
        "suggested_article_title": "Setting Up SSO with SAML 2.0 for Enterprise Accounts",
        "suggested_article_content": (
            "Enterprise accounts can use Single Sign-On (SSO) via SAML 2.0 with identity providers "
            "like Okta, Azure AD, or Google Workspace.\n\n"
            "**Prerequisites:**\n"
            "- Enterprise plan subscription\n"
            "- Admin access to your identity provider\n"
            "- Your SP Entity ID and ACS URL from our platform\n\n"
            "**Setup Steps:**\n"
            "1. In your dashboard: Settings > Security > SSO Configuration\n"
            "2. Copy your SP Entity ID and ACS URL\n"
            "3. In your IdP, create a new SAML application using these values\n"
            "4. Copy your IdP's SSO URL and certificate back into our dashboard\n"
            "5. Test login with a non-admin user first\n\n"
            "**Troubleshooting:** If SAML assertion fails, verify attribute mappings: "
            "email, firstName, lastName must match your IdP attribute names exactly."
        ),
    },
    {
        "topic": "Billing Cycle Changes and Proration Calculation",
        "gap_type": GapType.OUTDATED_ARTICLE,
        "priority": GapPriority.HIGH,
        "status": GapStatus.OPEN,
        "frequency": 23,
        "evidence_ticket_ids": ["TKT-1201", "TKT-1214", "TKT-1228", "TKT-1239"],
        "suggested_article_title": "Understanding Billing Cycles, Plan Changes, and Proration",
        "suggested_article_content": (
            "This article explains how billing works when customers change plans mid-cycle.\n\n"
            "**Proration Rules (Updated March 2026):**\n"
            "- Upgrades: Charged prorated amount immediately for remaining days in cycle\n"
            "- Downgrades: Credit applied to next billing cycle (not immediate refund)\n"
            "- Annual to Monthly: Allowed only at renewal date\n"
            "- Monthly to Annual: Can switch anytime, prorated credit applied\n\n"
            "**Example:** Customer on $50/month plan upgrades to $100/month on day 15 of 30-day cycle. "
            "They are charged: ($100 - $50) x (15/30) = $25 immediately.\n\n"
            "**What Changed:** As of January 2026, downgrade credits are now applied to next cycle "
            "instead of being refunded. Update any scripts or manual processes accordingly.\n\n"
            "**Processing Plan Changes:** Use Admin > Billing > Plan Change tool. "
            "Do NOT manually adjust invoices without manager approval."
        ),
    },

    # --- MEDIUM ---
    {
        "topic": "Mobile App Offline Mode and Data Sync Issues",
        "gap_type": GapType.MISSING_ARTICLE,
        "priority": GapPriority.MEDIUM,
        "status": GapStatus.OPEN,
        "frequency": 15,
        "evidence_ticket_ids": ["TKT-1301", "TKT-1315"],
        "suggested_article_title": "Troubleshooting Mobile App Offline Mode and Sync Failures",
        "suggested_article_content": (
            "The mobile app supports offline mode for viewing and creating records without internet. "
            "Here is how to troubleshoot common sync issues.\n\n"
            "**How Offline Mode Works:**\n"
            "- Data is cached locally for up to 7 days\n"
            "- Changes made offline are queued and sync when connection is restored\n"
            "- Conflicts are resolved by 'last write wins' with server taking priority\n\n"
            "**Common Issues:**\n"
            "- Sync stuck: Force close app and reopen. Check internet connection.\n"
            "- Data missing after sync: Check the conflict log in App Settings > Sync History\n"
            "- Large data set slow to sync: Initial sync can take 5-10 minutes on first load\n\n"
            "**Reset Sync:** Settings > Storage > Clear Cache > Resync. "
            "Warning: This will delete all unsynced offline changes."
        ),
    },
    {
        "topic": "Custom Domain Setup for White-Label Portals",
        "gap_type": GapType.INCOMPLETE_ARTICLE,
        "priority": GapPriority.MEDIUM,
        "status": GapStatus.IN_PROGRESS,
        "frequency": 11,
        "evidence_ticket_ids": ["TKT-0801", "TKT-0819"],
        "suggested_article_title": "Configuring a Custom Domain for Your Support Portal",
        "suggested_article_content": (
            "Enterprise and Premium plans can use a custom domain for the customer-facing support portal "
            "(e.g., support.yourcompany.com).\n\n"
            "**DNS Configuration:**\n"
            "1. In your dashboard: Settings > Portal > Custom Domain\n"
            "2. Enter your desired subdomain\n"
            "3. Add a CNAME record in your DNS provider pointing to: portal.ourplatform.com\n"
            "4. Add TXT record for domain verification: our-verify=<your-key>\n"
            "5. Wait for DNS propagation (up to 48 hours)\n"
            "6. SSL certificate is auto-provisioned via Let's Encrypt\n\n"
            "**Current Article Gap:** The existing article is missing information about "
            "Cloudflare proxy compatibility (orange cloud must be disabled for SSL provisioning) "
            "and wildcard subdomain support (not supported, must be exact subdomain)."
        ),
    },
    {
        "topic": "Team Permission Roles and Access Control",
        "gap_type": GapType.OUTDATED_ARTICLE,
        "priority": GapPriority.MEDIUM,
        "status": GapStatus.OPEN,
        "frequency": 18,
        "evidence_ticket_ids": ["TKT-1401", "TKT-1412", "TKT-1425"],
        "suggested_article_title": "User Roles, Permissions, and Access Control (2026 Update)",
        "suggested_article_content": (
            "This article documents the current role and permission structure as of Q1 2026.\n\n"
            "**Available Roles:**\n"
            "- Owner: Full access, billing, can delete account\n"
            "- Admin: Full access except billing and account deletion\n"
            "- Manager: Can manage team members, view all reports\n"
            "- Agent: Can manage assigned tickets and customers\n"
            "- Viewer: Read-only access to all data\n\n"
            "**What Changed in 2026:**\n"
            "- New 'Manager' role added (previously agents could not be promoted without full admin)\n"
            "- API key creation now restricted to Admin and Owner only\n"
            "- Viewers can no longer export reports (export now requires Agent role minimum)\n\n"
            "**Updating Roles:** Settings > Team > Members > Edit Role. "
            "Role changes take effect immediately. Downgrading a role revokes access instantly."
        ),
    },

    # --- LOW ---
    {
        "topic": "Keyboard Shortcuts in the Dashboard",
        "gap_type": GapType.MISSING_ARTICLE,
        "priority": GapPriority.LOW,
        "status": GapStatus.OPEN,
        "frequency": 6,
        "evidence_ticket_ids": ["TKT-1501"],
        "suggested_article_title": "Keyboard Shortcuts and Power User Tips for the Dashboard",
        "suggested_article_content": (
            "Speed up your workflow with these keyboard shortcuts available across the platform.\n\n"
            "**Global Shortcuts:**\n"
            "- G then T: Go to Tickets\n"
            "- G then D: Go to Dashboard\n"
            "- G then K: Go to Knowledge Base\n"
            "- ?: Open shortcut reference panel\n"
            "- Esc: Close current modal\n\n"
            "**Ticket View:**\n"
            "- R: Reply to ticket\n"
            "- N: Add internal note\n"
            "- S: Change status\n"
            "- A: Assign ticket\n"
            "- Ctrl+Enter: Submit reply\n\n"
            "**Search:**\n"
            "- Ctrl+K (Cmd+K on Mac): Open global search\n"
            "- Type # to search by ticket number\n"
            "- Type @ to search by agent name"
        ),
    },
    {
        "topic": "Dark Mode and UI Accessibility Settings",
        "gap_type": GapType.MISSING_ARTICLE,
        "priority": GapPriority.LOW,
        "status": GapStatus.RESOLVED,
        "frequency": 4,
        "evidence_ticket_ids": ["TKT-0701"],
        "suggested_article_title": "Accessibility Settings: Dark Mode, Font Size, and High Contrast",
        "suggested_article_content": (
            "The platform supports several accessibility and display settings to improve usability.\n\n"
            "**Dark Mode:**\n"
            "- Toggle in the top-right user menu > Appearance\n"
            "- Or use system preference: follows your OS dark/light mode automatically\n\n"
            "**Font Size:**\n"
            "- Settings > Appearance > Text Size: Small / Medium / Large\n\n"
            "**High Contrast Mode:**\n"
            "- Settings > Accessibility > Enable High Contrast\n"
            "- Increases color contrast ratios to meet WCAG 2.1 AA standards\n\n"
            "**Screen Reader Support:**\n"
            "- The platform is compatible with NVDA, JAWS, and VoiceOver\n"
            "- All interactive elements have ARIA labels"
        ),
    },
]


async def seed_gaps():
    await init_db()

    async with async_session_factory() as db:
        gaps = [KnowledgeGap(**g) for g in GAPS]
        db.add_all(gaps)
        await db.commit()

        print("Knowledge gaps seeded successfully!")
        print(f"  Total gaps: {len(GAPS)}")
        by_status = {}
        by_priority = {}
        for g in GAPS:
            by_status[g["status"].value] = by_status.get(g["status"].value, 0) + 1
            by_priority[g["priority"].value] = by_priority.get(g["priority"].value, 0) + 1
        for status, count in by_status.items():
            print(f"  {status}: {count}")
        print("  By priority:")
        for priority, count in by_priority.items():
            print(f"    {priority}: {count}")


if __name__ == "__main__":
    asyncio.run(seed_gaps())
